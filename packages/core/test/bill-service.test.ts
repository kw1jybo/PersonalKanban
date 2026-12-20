import { BillIdSchema, CreateBillInputSchema, type CreateBillInput } from '@personalkanban/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import type { BillService } from '../src/bill-service';
import { NotFoundError, ValidationError } from '../src/errors';
import type { PaymentRepository } from '../src/payment-repository';
import * as th from './test-fixtures';

const UNKNOWN = BillIdSchema.parse('unknown');
const TODAY = '2026-12-17';

function newBill(overrides: Record<string, unknown> = {}): CreateBillInput {
  return CreateBillInputSchema.parse({
    name: 'Rent',
    amountCents: null,
    notes: '',
    frequency: 'monthly',
    due: { kind: 'day', day: 15 },
    firstMonth: '2026-10',
    lastMonth: null,
    ...overrides,
  });
}

describe('BillService', () => {
  let service: BillService;
  let payments: PaymentRepository;

  beforeEach(() => {
    ({ billService: service, payments } = th.makeTestService());
  });

  const markDecember = (billId = 'bill-1') =>
    service.markPaid(th.makePayment({ billId, period: '2026-12', paidOn: '2026-12-10' }));

  describe('creating and listing', () => {
    it('creates a bill with a new id', async () => {
      const created = await service.createBill(newBill());

      const listed = await service.listBills();
      expect(created).toStrictEqual({ ...newBill(), id: 'bill-1' });
      expect(listed).toStrictEqual([created]);
    });

    it('lists bills by name, whatever order they were made in', async () => {
      for (const name of ['water', 'Gas', 'Rent']) {
        await service.createBill(newBill({ name }));
      }

      const listed = await service.listBills();

      expect(listed.map((bill) => bill.name)).toStrictEqual(['Gas', 'Rent', 'water']);
    });

    it('allows two bills of the same name', async () => {
      await service.createBill(newBill());
      await service.createBill(newBill());

      expect(await service.listBills()).toHaveLength(2);
    });
  });

  describe('updating', () => {
    it('replaces the fields of the bill', async () => {
      const created = await service.createBill(newBill());
      const changes = {
        ...created,
        name: 'Mortgage',
        due: { kind: 'week' as const, week: 2 as const },
      };

      const updated = await service.updateBill(changes);

      expect(updated).toStrictEqual(changes);
      expect(await service.listBills()).toStrictEqual([changes]);
    });

    it('refuses an unknown bill', async () => {
      const updating = service.updateBill(th.makeBill({ id: 'unknown' }));

      await expect(updating).rejects.toThrow(new NotFoundError('Bill', 'unknown'));
    });

    it('keeps a month paid when the day of the bill changes', async () => {
      const created = await service.createBill(newBill());
      await markDecember();

      await service.updateBill({ ...created, due: { kind: 'day', day: 28 } });

      const [entry] = await service.getCalendar({ month: '2026-12', today: TODAY });
      expect([entry?.dueOn, entry?.status]).toStrictEqual(['2026-12-28', 'paid']);
    });
  });

  describe('deleting', () => {
    it('removes the bill and its payments, and returns it', async () => {
      const created = await service.createBill(newBill());
      await service.createBill(newBill({ name: 'Water' }));
      await markDecember('bill-1');
      await markDecember('bill-2');

      const deleted = await service.deleteBill({ id: created.id });

      expect(deleted).toStrictEqual(created);
      expect((await service.listBills()).map((bill) => bill.name)).toStrictEqual(['Water']);
      expect((await payments.list()).map((payment) => payment.billId)).toStrictEqual(['bill-2']);
    });

    it('refuses an unknown bill', async () => {
      const deleting = service.deleteBill({ id: UNKNOWN });

      await expect(deleting).rejects.toThrow(new NotFoundError('Bill', 'unknown'));
    });
  });

  describe('marking paid', () => {
    beforeEach(async () => {
      await service.createBill(newBill());
    });

    it('records the payment, which shows on the calendar as paid', async () => {
      const payment = th.makePayment({ amountCents: 120_000 });

      const marked = await service.markPaid(payment);

      const [entry] = await service.getCalendar({ month: '2026-12', today: TODAY });
      expect(marked).toStrictEqual(payment);
      expect([entry?.status, entry?.payment]).toStrictEqual(['paid', payment]);
    });

    it('replaces the payment when the period is marked again', async () => {
      await markDecember();
      const corrected = th.makePayment({ paidOn: '2026-12-11', amountCents: 5000 });

      await service.markPaid(corrected);

      expect(await payments.list()).toStrictEqual([corrected]);
    });

    it('pays each period on its own', async () => {
      await markDecember();

      const december = await service.getCalendar({ month: '2026-12', today: TODAY });
      const november = await service.getCalendar({ month: '2026-11', today: TODAY });

      expect([december[0]?.status, november[0]?.status]).toStrictEqual(['paid', 'late']);
    });

    it('refuses an unknown bill', async () => {
      const marking = markDecember('unknown');

      await expect(marking).rejects.toThrow(new NotFoundError('Bill', 'unknown'));
    });

    it.each([
      { name: 'a month before the bill starts', period: '2026-09' },
      { name: 'a date for a bill that is paid by the month', period: '2026-12-15' },
    ])('refuses $name', async ({ period }) => {
      const marking = service.markPaid(th.makePayment({ period }));

      await expect(marking).rejects.toThrow(ValidationError);
      expect(await payments.list()).toStrictEqual([]);
    });

    it('refuses a month a quarterly bill skips', async () => {
      await service.createBill(newBill({ frequency: 'quarterly', firstMonth: '2026-10' }));

      const skipped = service.markPaid(th.makePayment({ billId: 'bill-2', period: '2026-11' }));
      const due = service.markPaid(th.makePayment({ billId: 'bill-2', period: '2027-01' }));

      await expect(skipped).rejects.toThrow(ValidationError);
      await expect(due).resolves.toBeDefined();
    });

    it('takes a date that is a day of the week for a weekly bill, and no other', async () => {
      await service.createBill(
        newBill({ frequency: 'weekly', due: { kind: 'weekday', weekday: 5 } }),
      );

      const friday = service.markPaid(
        th.makePayment({ billId: 'bill-2', period: '2026-12-04', paidOn: '2026-12-04' }),
      );
      const saturday = service.markPaid(th.makePayment({ billId: 'bill-2', period: '2026-12-05' }));
      const month = service.markPaid(th.makePayment({ billId: 'bill-2', period: '2026-12' }));

      await expect(friday).resolves.toBeDefined();
      await expect(saturday).rejects.toThrow(ValidationError);
      await expect(month).rejects.toThrow(ValidationError);
    });

    it('keeps both of two payments made at once', async () => {
      await service.createBill(newBill({ name: 'Water' }));

      await Promise.all([markDecember('bill-1'), markDecember('bill-2')]);

      expect(await payments.list()).toHaveLength(2);
    });
  });

  describe('undoing', () => {
    beforeEach(async () => {
      await service.createBill(newBill());
      await markDecember();
    });

    it('makes the period unpaid again', async () => {
      await service.undoPaid({ billId: th.makeBill().id, period: '2026-12' });

      const [entry] = await service.getCalendar({ month: '2026-12', today: TODAY });
      expect([entry?.status, entry?.payment]).toStrictEqual(['late', null]);
    });

    it('does nothing when the period was not paid', async () => {
      const undoing = service.undoPaid({ billId: th.makeBill().id, period: '2026-11' });

      await expect(undoing).resolves.toBeUndefined();
      expect(await payments.list()).toHaveLength(1);
    });

    it('refuses an unknown bill', async () => {
      const undoing = service.undoPaid({ billId: UNKNOWN, period: '2026-12' });

      await expect(undoing).rejects.toThrow(new NotFoundError('Bill', 'unknown'));
    });
  });

  describe('the calendar', () => {
    it('gives only the bills due in the month asked for', async () => {
      await service.createBill(newBill({ firstMonth: '2026-12' }));

      const november = await service.getCalendar({ month: '2026-11', today: TODAY });
      const december = await service.getCalendar({ month: '2026-12', today: TODAY });

      expect([november.length, december.length]).toStrictEqual([0, 1]);
    });

    it('counts a bill as late from the day after it is due, by the day it is given', async () => {
      await service.createBill(newBill());

      const early = await service.getCalendar({ month: '2026-12', today: '2026-12-15' });
      const later = await service.getCalendar({ month: '2026-12', today: '2026-12-16' });

      expect([early[0]?.status, later[0]?.status]).toStrictEqual(['upcoming', 'late']);
    });
  });

  describe('earlier unpaid bills', () => {
    it('lists unpaid times before this month, oldest first, and leaves out paid ones', async () => {
      await service.createBill(newBill({ firstMonth: '2026-09' }));
      await service.markPaid(th.makePayment({ period: '2026-10' }));

      const earlier = await service.listEarlierUnpaid({ today: TODAY });

      const periods = earlier.map((entry) => entry.period);
      expect(periods).toStrictEqual(['2026-09', '2026-11']);
    });

    it('leaves out this month, which is on the calendar', async () => {
      await service.createBill(newBill({ firstMonth: '2026-12' }));

      const earlier = await service.listEarlierUnpaid({ today: TODAY });

      expect(earlier).toStrictEqual([]);
    });
  });
});
