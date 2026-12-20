import { BillIdSchema } from '@personalkanban/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PaymentRepository } from '../src/payment-repository';
import * as th from './test-fixtures';

/** A fresh, empty repository for one test, and how to clean up after it. */
export interface PaymentRepositoryUnderTest {
  repository: PaymentRepository;
  dispose?: () => Promise<void>;
}

export function describePaymentRepository(
  name: string,
  makeRepository: () => Promise<PaymentRepositoryUnderTest>,
): void {
  describe(name, () => {
    let repository: PaymentRepository;
    let dispose: (() => Promise<void>) | undefined;

    beforeEach(async () => {
      const made = await makeRepository();
      repository = made.repository;
      dispose = made.dispose;
    });

    afterEach(async () => {
      await dispose?.();
    });

    const december = th.makePayment();
    const november = th.makePayment({ period: '2026-11', amountCents: 120_000 });
    const friday = th.makePayment({ billId: 'bill-2', period: '2026-12-04', paidOn: '2026-12-05' });

    it('returns saved payments from get and list', async () => {
      await repository.save(december);
      await repository.save(november);
      await repository.save(friday);

      const found = await repository.get(november.billId, november.period);
      const listed = await repository.list();

      expect(found).toStrictEqual(november);
      expect(listed).toStrictEqual([december, november, friday]);
    });

    it('returns undefined from get for a period that was not paid', async () => {
      await repository.save(december);

      const found = await repository.get(december.billId, '2026-11');
      const otherBill = await repository.get(BillIdSchema.parse('bill-9'), december.period);

      expect([found, otherBill]).toStrictEqual([undefined, undefined]);
    });

    it('replaces a payment saved twice for the same bill and period', async () => {
      await repository.save(december);
      const corrected = th.makePayment({ paidOn: '2026-12-11', amountCents: 5000 });

      await repository.save(corrected);

      const listed = await repository.list();
      expect(listed).toStrictEqual([corrected]);
    });

    it('removes the one payment it deletes, and says whether there was one', async () => {
      await repository.save(december);
      await repository.save(november);

      const first = await repository.delete(december.billId, december.period);
      const again = await repository.delete(december.billId, december.period);

      const listed = await repository.list();
      expect([first, again]).toStrictEqual([true, false]);
      expect(listed).toStrictEqual([november]);
    });

    it('removes every payment of one bill and no other', async () => {
      await repository.save(december);
      await repository.save(november);
      await repository.save(friday);

      await repository.deleteForBill(december.billId);

      const listed = await repository.list();
      expect(listed).toStrictEqual([friday]);
    });

    it('does not change a stored payment when a returned one is changed', async () => {
      await repository.save(december);

      const fetched = await repository.get(december.billId, december.period);
      for (const payment of [...(await repository.list()), ...(fetched ? [fetched] : [])]) {
        payment.amountCents = 1;
      }

      const listed = await repository.list();
      expect(listed).toStrictEqual([december]);
    });
  });
}
