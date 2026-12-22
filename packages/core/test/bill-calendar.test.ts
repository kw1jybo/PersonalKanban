import { describe, expect, it } from 'vitest';
import { entriesInMonth, unpaidEntriesBefore } from '../src/bill-calendar';
import * as th from './test-fixtures';

const rent = th.makeBill({ firstMonth: '2026-10' });
const water = th.makeBill({ id: 'bill-2', name: 'Water', due: { kind: 'day', day: 15 } });
const phone = th.makeBill({ id: 'bill-3', name: 'Phone', due: { kind: 'day', day: 3 } });

describe('entriesInMonth', () => {
  it('says whether each is paid, late or not yet due, from the day it is passed', () => {
    const payments = [th.makePayment({ billId: 'bill-1', period: '2026-12' })];

    const entries = entriesInMonth([rent, phone, water], payments, '2026-12', '2026-12-15');

    const statuses = entries.map((entry) => [entry.bill.name, entry.dueOn, entry.status]);
    expect(statuses).toStrictEqual([
      ['Phone', '2026-12-03', 'late'],
      ['Rent', '2026-12-15', 'paid'],
      ['Water', '2026-12-15', 'upcoming'],
    ]);
  });

  it('is late from the day after the due day and not before', () => {
    const onDay = entriesInMonth([rent], [], '2026-12', '2026-12-15');
    const dayAfter = entriesInMonth([rent], [], '2026-12', '2026-12-16');

    expect([onDay[0]?.status, dayAfter[0]?.status]).toStrictEqual(['upcoming', 'late']);
  });

  it('puts the payment on the entry it pays', () => {
    const payment = th.makePayment({ amountCents: 9900 });

    const [entry] = entriesInMonth([rent], [payment], '2026-12', '2026-12-20');

    expect(entry?.payment).toStrictEqual(payment);
    expect(entry?.period).toBe('2026-12');
  });

  it('does not count a payment for another bill or another period', () => {
    const payments = [th.makePayment({ billId: 'bill-9' }), th.makePayment({ period: '2026-11' })];

    const [entry] = entriesInMonth([rent], payments, '2026-12', '2026-12-01');

    expect(entry?.status).toBe('upcoming');
  });

  it('gives each week of a weekly bill its own entry and its own payment', () => {
    const bins = th.makeBill({
      frequency: 'weekly',
      due: { kind: 'weekday', weekday: 5 },
      firstMonth: '2026-12',
    });
    const payments = [th.makePayment({ period: '2026-12-04', paidOn: '2026-12-04' })];

    const entries = entriesInMonth([bins], payments, '2026-12', '2026-12-12');

    const statuses = entries.map((entry) => [entry.period, entry.status]);
    expect(statuses).toStrictEqual([
      ['2026-12-04', 'paid'],
      ['2026-12-11', 'late'],
      ['2026-12-18', 'upcoming'],
      ['2026-12-25', 'upcoming'],
    ]);
  });

  it('is empty when no bill is due in the month', () => {
    const entries = entriesInMonth([rent], [], '2026-09', '2026-12-15');

    expect(entries).toStrictEqual([]);
  });
});

describe('unpaidEntriesBefore', () => {
  it('lists each unpaid time before the month, oldest first, all late', () => {
    const payments = [th.makePayment({ period: '2026-11' })];

    const entries = unpaidEntriesBefore([rent], payments, '2026-12', '2026-12-17');

    const found = entries.map((entry) => [entry.period, entry.status]);
    expect(found).toStrictEqual([['2026-10', 'late']]);
  });

  it('leaves out the month itself and the months after', () => {
    const entries = unpaidEntriesBefore([rent], [], '2026-11', '2026-11-20');

    const periods = entries.map((entry) => entry.period);
    expect(periods).toStrictEqual(['2026-10']);
  });

  it('stops at the last month of a bill that has ended', () => {
    const ended = th.makeBill({ firstMonth: '2026-08', lastMonth: '2026-09' });

    const entries = unpaidEntriesBefore([ended], [], '2026-12', '2026-12-17');

    const periods = entries.map((entry) => entry.period);
    expect(periods).toStrictEqual(['2026-08', '2026-09']);
  });

  it('is empty for a bill that starts this month', () => {
    const entries = unpaidEntriesBefore(
      [th.makeBill({ firstMonth: '2026-12' })],
      [],
      '2026-12',
      '2026-12-17',
    );

    expect(entries).toStrictEqual([]);
  });
});
