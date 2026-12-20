import { describe, expect, it } from 'vitest';
import {
  BILL_NAME_MAX_LENGTH,
  AMOUNT_CENTS_MAX,
  BillSchema,
  CreateBillInputSchema,
  MarkPaidInputSchema,
  MonthSchema,
  UndoPaidInputSchema,
  UpdateBillInputSchema,
} from '../../src/schemas/bill';

const validBill = {
  name: 'Rent',
  amountCents: 120_000,
  notes: '',
  frequency: 'monthly',
  due: { kind: 'day', day: 15 },
  firstMonth: '2026-12',
  lastMonth: null,
};

describe('CreateBillInputSchema', () => {
  it.each([
    { name: 'a monthly bill on a day', input: validBill },
    { name: 'no amount', input: { ...validBill, amountCents: null } },
    { name: 'an amount of nothing', input: { ...validBill, amountCents: 0 } },
    {
      name: 'a bill in a week of the month',
      input: { ...validBill, due: { kind: 'week', week: 3 } },
    },
    {
      name: 'a bill in the last week',
      input: { ...validBill, due: { kind: 'week', week: 'last' } },
    },
    {
      name: 'a weekly bill on a day of the week',
      input: { ...validBill, frequency: 'weekly', due: { kind: 'weekday', weekday: 0 } },
    },
    { name: 'a last month the same as the first', input: { ...validBill, lastMonth: '2026-12' } },
    {
      name: 'a name at max length',
      input: { ...validBill, name: 'a'.repeat(BILL_NAME_MAX_LENGTH) },
    },
  ])('accepts $name', ({ input }) => {
    const result = CreateBillInputSchema.safeParse(input);

    expect(result.success).toBe(true);
  });

  it('trims the name', () => {
    const result = CreateBillInputSchema.parse({ ...validBill, name: '  Rent \n' });

    expect(result.name).toBe('Rent');
  });

  it.each([
    { name: 'an empty name', input: { ...validBill, name: '' }, path: ['name'] },
    { name: 'a blank name', input: { ...validBill, name: '   ' }, path: ['name'] },
    {
      name: 'a long name',
      input: { ...validBill, name: 'a'.repeat(BILL_NAME_MAX_LENGTH + 1) },
      path: ['name'],
    },
    { name: 'a negative amount', input: { ...validBill, amountCents: -1 }, path: ['amountCents'] },
    { name: 'a decimal amount', input: { ...validBill, amountCents: 10.5 }, path: ['amountCents'] },
    {
      name: 'an amount too large',
      input: { ...validBill, amountCents: AMOUNT_CENTS_MAX + 1 },
      path: ['amountCents'],
    },
    {
      name: 'a frequency that is not one',
      input: { ...validBill, frequency: 'daily' },
      path: ['frequency'],
    },
    { name: 'day 0', input: { ...validBill, due: { kind: 'day', day: 0 } }, path: ['due', 'day'] },
    {
      name: 'day 32',
      input: { ...validBill, due: { kind: 'day', day: 32 } },
      path: ['due', 'day'],
    },
    {
      name: 'week 5',
      input: { ...validBill, due: { kind: 'week', week: 5 } },
      path: ['due', 'week'],
    },
    { name: 'a month 13', input: { ...validBill, firstMonth: '2026-13' }, path: ['firstMonth'] },
    {
      name: 'a month with a day',
      input: { ...validBill, firstMonth: '2026-12-01' },
      path: ['firstMonth'],
    },
    {
      name: 'a last month before the first',
      input: { ...validBill, lastMonth: '2026-11' },
      path: ['lastMonth'],
    },
    {
      name: 'a weekly bill on a day of the month',
      input: { ...validBill, frequency: 'weekly' },
      path: ['due'],
    },
    {
      name: 'a monthly bill on a day of the week',
      input: { ...validBill, due: { kind: 'weekday', weekday: 2 } },
      path: ['due'],
    },
  ])('rejects $name', ({ input, path }) => {
    const result = CreateBillInputSchema.safeParse(input);

    const paths = result.error?.issues.map((issue) => issue.path);
    expect(paths).toStrictEqual([path]);
  });
});

describe('BillSchema and UpdateBillInputSchema', () => {
  it('need an id, and keep the rules that tie fields together', () => {
    const withId = { ...validBill, id: 'bill-1' };

    expect(BillSchema.safeParse(withId).success).toBe(true);
    expect(BillSchema.safeParse(validBill).success).toBe(false);
    expect(UpdateBillInputSchema.safeParse({ ...withId, lastMonth: '2026-01' }).success).toBe(
      false,
    );
  });
});

describe('MonthSchema', () => {
  it.each(['2026-01', '2026-12', '1999-06'])('accepts %s', (month) => {
    expect(MonthSchema.safeParse(month).success).toBe(true);
  });

  it.each(['2026-00', '2026-13', '2026-1', '26-01', '2026-01-01', ''])('rejects %s', (month) => {
    expect(MonthSchema.safeParse(month).success).toBe(false);
  });
});

describe('MarkPaidInputSchema', () => {
  it('takes a month for a period, and leaves the amount empty when it is not sent', () => {
    const result = MarkPaidInputSchema.parse({
      billId: 'bill-1',
      period: '2026-12',
      paidOn: '2026-12-10',
    });

    expect(result).toStrictEqual({
      billId: 'bill-1',
      period: '2026-12',
      paidOn: '2026-12-10',
      amountCents: null,
    });
  });

  it('takes a date for a period, for a weekly bill', () => {
    const result = MarkPaidInputSchema.safeParse({
      billId: 'bill-1',
      period: '2026-12-04',
      paidOn: '2026-12-04',
      amountCents: 500,
    });

    expect(result.success).toBe(true);
  });

  it.each([
    { name: 'a period that is not a month or a date', period: '2026', paidOn: '2026-12-10' },
    { name: 'a date that is not a day', period: '2026-12', paidOn: '2026-12-32' },
    { name: 'a date with a time', period: '2026-12', paidOn: '2026-12-10T10:00:00Z' },
  ])('rejects $name', ({ period, paidOn }) => {
    const result = MarkPaidInputSchema.safeParse({ billId: 'bill-1', period, paidOn });

    expect(result.success).toBe(false);
  });
});

describe('UndoPaidInputSchema', () => {
  it('needs the bill and the period', () => {
    expect(UndoPaidInputSchema.safeParse({ billId: 'bill-1', period: '2026-12' }).success).toBe(
      true,
    );
    expect(UndoPaidInputSchema.safeParse({ billId: 'bill-1' }).success).toBe(false);
  });
});
