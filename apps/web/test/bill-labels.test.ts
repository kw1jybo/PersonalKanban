import { BillSchema, PaymentSchema, type BillEntry, type BillStatus } from '@personalkanban/shared';
import { describe, expect, it } from 'vitest';
import { describeSchedule, ordinal } from '../src/bill-labels';
import { countUnpaid } from '../src/unpaid-count';

describe('ordinal', () => {
  it.each([
    [1, '1st'],
    [2, '2nd'],
    [3, '3rd'],
    [4, '4th'],
    [11, '11th'],
    [12, '12th'],
    [13, '13th'],
    [21, '21st'],
    [22, '22nd'],
    [23, '23rd'],
    [31, '31st'],
  ])('writes %i as %s', (value, text) => {
    expect(ordinal(value)).toBe(text);
  });
});

describe('describeSchedule', () => {
  it.each([
    {
      name: 'a day of the month',
      bill: { frequency: 'monthly', due: { kind: 'day', day: 15 } } as const,
      text: 'Every month, on the 15th',
    },
    {
      name: 'a week of the month',
      bill: { frequency: 'quarterly', due: { kind: 'week', week: 3 } } as const,
      text: 'Every 3 months, in the 3rd week',
    },
    {
      name: 'the last week',
      bill: { frequency: 'yearly', due: { kind: 'week', week: 'last' } } as const,
      text: 'Every year, in the last week',
    },
    {
      name: 'a day of the week',
      bill: { frequency: 'weekly', due: { kind: 'weekday', weekday: 5 } } as const,
      text: 'Every week, on Fridays',
    },
    {
      name: 'a bill paid once',
      bill: { frequency: 'once', due: { kind: 'day', day: 1 } } as const,
      text: 'Once, on the 1st',
    },
  ])('says $name', ({ bill, text }) => {
    expect(describeSchedule(bill)).toBe(text);
  });
});

describe('countUnpaid', () => {
  const bill = BillSchema.parse({
    id: 'bill-1',
    name: 'Rent',
    amountCents: null,
    notes: '',
    frequency: 'monthly',
    due: { kind: 'day', day: 15 },
    firstMonth: '2026-12',
    lastMonth: null,
  });
  const payment = PaymentSchema.parse({
    billId: 'bill-1',
    period: '2026-12',
    paidOn: '2026-12-10',
    amountCents: null,
  });
  const entry = (status: BillStatus): BillEntry => ({
    bill,
    period: '2026-12',
    dueOn: '2026-12-15',
    status,
    payment: status === 'paid' ? payment : null,
  });

  it('counts the unpaid ones, late ones included, and not the paid', () => {
    const entries = [entry('paid'), entry('late'), entry('upcoming'), entry('paid'), entry('late')];

    expect(countUnpaid(entries)).toBe(3);
  });

  it('is zero for none', () => {
    expect(countUnpaid([])).toBe(0);
  });
});
