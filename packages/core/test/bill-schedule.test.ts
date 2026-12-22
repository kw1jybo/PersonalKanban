import { describe, expect, it } from 'vitest';
import {
  addMonths,
  daysInMonth,
  dueDatesInMonth,
  isLate,
  monthOf,
  weekdayOfFirst,
} from '../src/bill-schedule';
import * as th from './test-fixtures';

const SUNDAY = 0;
const MONDAY = 1;
const FRIDAY = 5;

/** The days a bill sits on in a month, which is what most of these tests are about. */
function daysOf(bill: ReturnType<typeof th.makeBill>, month: string): string[] {
  return dueDatesInMonth(bill, month).map((due) => due.dueOn);
}

describe('daysInMonth', () => {
  it.each([
    { month: '2026-01', days: 31 },
    { month: '2026-04', days: 30 },
    { month: '2026-02', days: 28 },
    { month: '2028-02', days: 29 },
    { month: '2100-02', days: 28 },
    { month: '2000-02', days: 29 },
  ])('gives $days days for $month', ({ month, days }) => {
    expect(daysInMonth(month)).toBe(days);
  });
});

describe('weekdayOfFirst', () => {
  it.each([
    { month: '2026-12', weekday: 2 },
    { month: '2026-08', weekday: 6 },
    { month: '2027-02', weekday: 1 },
    { month: '2026-02', weekday: 0 },
  ])('starts $month on day $weekday', ({ month, weekday }) => {
    expect(weekdayOfFirst(month)).toBe(weekday);
  });
});

describe('monthOf', () => {
  it('names the month of a date', () => {
    expect(monthOf('2026-12-19')).toBe('2026-12');
  });
});

describe('addMonths', () => {
  it.each([
    { month: '2026-03', count: 1, result: '2026-04' },
    { month: '2026-12', count: 1, result: '2027-01' },
    { month: '2026-01', count: -1, result: '2025-12' },
    { month: '2026-06', count: 0, result: '2026-06' },
    { month: '2026-11', count: 14, result: '2028-01' },
    { month: '2026-02', count: -14, result: '2024-12' },
  ])('is $result for $count months from $month', ({ month, count, result }) => {
    expect(addMonths(month, count)).toBe(result);
  });
});

describe('isLate', () => {
  it.each([
    { today: '2026-12-18', late: false },
    { today: '2026-12-19', late: false },
    { today: '2026-12-20', late: true },
    { today: '2027-01-01', late: true },
  ])('is $late on $today for a bill due on 2026-12-19', ({ today, late }) => {
    expect(isLate('2026-12-19', today)).toBe(late);
  });
});

describe('dueDatesInMonth for a day of the month', () => {
  const on31st = th.makeBill({ due: { kind: 'day', day: 31 } });

  it.each([
    { month: '2026-01', day: '2026-01-31' },
    { month: '2026-02', day: '2026-02-28' },
    { month: '2028-02', day: '2028-02-29' },
    { month: '2026-04', day: '2026-04-30' },
    { month: '2026-12', day: '2026-12-31' },
  ])('puts a bill on the 31st on $day', ({ month, day }) => {
    expect(dueDatesInMonth(on31st, month)).toStrictEqual([{ period: month, dueOn: day }]);
  });

  it('puts a bill on the 1st on the 1st', () => {
    const bill = th.makeBill({ due: { kind: 'day', day: 1 } });

    expect(daysOf(bill, '2026-12')).toStrictEqual(['2026-12-01']);
  });
});

describe('dueDatesInMonth for a week of the month', () => {
  const inWeek = (week: 1 | 2 | 3 | 4 | 'last') =>
    th.makeBill({ due: { kind: 'week', week }, firstMonth: '2026-01' });

  // December 2026 starts on a Tuesday, August 2026 on a Saturday and February 2027 on a Monday.
  it.each([
    { month: '2026-12', week: 1 as const, day: '2026-12-05' },
    { month: '2026-12', week: 2 as const, day: '2026-12-12' },
    { month: '2026-12', week: 3 as const, day: '2026-12-19' },
    { month: '2026-12', week: 4 as const, day: '2026-12-26' },
    { month: '2026-12', week: 'last' as const, day: '2026-12-31' },
    { month: '2026-08', week: 1 as const, day: '2026-08-01' },
    { month: '2026-08', week: 2 as const, day: '2026-08-08' },
    { month: '2026-08', week: 3 as const, day: '2026-08-15' },
    { month: '2026-08', week: 4 as const, day: '2026-08-22' },
    { month: '2026-08', week: 'last' as const, day: '2026-08-31' },
    { month: '2027-02', week: 1 as const, day: '2027-02-06' },
    { month: '2027-02', week: 2 as const, day: '2027-02-13' },
    { month: '2027-02', week: 3 as const, day: '2027-02-20' },
    { month: '2027-02', week: 4 as const, day: '2027-02-27' },
    { month: '2027-02', week: 'last' as const, day: '2027-02-28' },
  ])('puts week $week of $month on $day', ({ month, week, day }) => {
    expect(dueDatesInMonth(inWeek(week), month)).toStrictEqual([{ period: month, dueOn: day }]);
  });

  it('makes the 4th week the last in a month of exactly four rows', () => {
    // February 2026 starts on a Sunday and has 28 days.
    expect(daysOf(inWeek(4), '2026-02')).toStrictEqual(['2026-02-28']);
    expect(daysOf(inWeek('last'), '2026-02')).toStrictEqual(['2026-02-28']);
  });

  it('is late the day after the week ends', () => {
    const [due] = dueDatesInMonth(inWeek(3), '2026-12');

    expect(isLate(due?.dueOn ?? '', '2026-12-19')).toBe(false);
    expect(isLate(due?.dueOn ?? '', '2026-12-20')).toBe(true);
  });
});

describe('dueDatesInMonth for a day of the week', () => {
  const everyFriday = th.makeBill({
    frequency: 'weekly',
    due: { kind: 'weekday', weekday: FRIDAY },
  });

  it('gives every such day of the month, each as its own period', () => {
    const dates = dueDatesInMonth(everyFriday, '2026-12');

    expect(dates).toStrictEqual(
      ['2026-12-04', '2026-12-11', '2026-12-18', '2026-12-25'].map((day) => ({
        period: day,
        dueOn: day,
      })),
    );
  });

  it('gives five when the month has five of them', () => {
    const bill = th.makeBill({ frequency: 'weekly', due: { kind: 'weekday', weekday: SUNDAY } });

    expect(daysOf(bill, '2026-08')).toStrictEqual([
      '2026-08-02',
      '2026-08-09',
      '2026-08-16',
      '2026-08-23',
      '2026-08-30',
    ]);
  });

  it('carries on across a month boundary', () => {
    const bill = th.makeBill({ frequency: 'weekly', due: { kind: 'weekday', weekday: MONDAY } });

    expect(daysOf(bill, '2026-11')).toStrictEqual([
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
    ]);
    expect(daysOf(bill, '2026-12')).toStrictEqual([
      '2026-12-07',
      '2026-12-14',
      '2026-12-21',
      '2026-12-28',
    ]);
  });

  it('starts in its first month, on the first such day', () => {
    const bill = th.makeBill({
      frequency: 'weekly',
      due: { kind: 'weekday', weekday: MONDAY },
      firstMonth: '2026-12',
    });

    expect(daysOf(bill, '2026-11')).toStrictEqual([]);
    expect(daysOf(bill, '2026-12')[0]).toBe('2026-12-07');
  });
});

describe('dueDatesInMonth for how often a bill repeats', () => {
  const monthsWith = (bill: ReturnType<typeof th.makeBill>, months: string[]) =>
    months.filter((month) => dueDatesInMonth(bill, month).length > 0);

  const YEAR_OF_MONTHS = [
    '2026-01',
    '2026-02',
    '2026-03',
    '2026-04',
    '2026-05',
    '2026-06',
    '2026-07',
    '2026-08',
    '2026-09',
    '2026-10',
    '2026-11',
    '2026-12',
    '2027-01',
    '2027-02',
    '2027-03',
  ];

  it('falls in only its first month when it is once', () => {
    const bill = th.makeBill({ frequency: 'once', firstMonth: '2026-04' });

    expect(monthsWith(bill, YEAR_OF_MONTHS)).toStrictEqual(['2026-04']);
  });

  it('falls in every month from its first when it is monthly', () => {
    const bill = th.makeBill({ frequency: 'monthly', firstMonth: '2026-11' });

    expect(monthsWith(bill, YEAR_OF_MONTHS)).toStrictEqual([
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
      '2027-03',
    ]);
  });

  it('falls every third month from its first when it is quarterly', () => {
    const bill = th.makeBill({ frequency: 'quarterly', firstMonth: '2026-02' });

    expect(monthsWith(bill, YEAR_OF_MONTHS)).toStrictEqual([
      '2026-02',
      '2026-05',
      '2026-08',
      '2026-11',
      '2027-02',
    ]);
  });

  it('falls in the same month each year when it is yearly', () => {
    const bill = th.makeBill({ frequency: 'yearly', firstMonth: '2026-03' });

    expect(monthsWith(bill, [...YEAR_OF_MONTHS, '2028-03', '2028-04'])).toStrictEqual([
      '2026-03',
      '2027-03',
      '2028-03',
    ]);
  });

  it('does not fall before its first month', () => {
    const bill = th.makeBill({ firstMonth: '2026-06' });

    expect(dueDatesInMonth(bill, '2026-05')).toStrictEqual([]);
    expect(dueDatesInMonth(bill, '2025-12')).toStrictEqual([]);
  });

  it('does not fall after its last month, and falls in it', () => {
    const bill = th.makeBill({ firstMonth: '2026-01', lastMonth: '2026-03' });

    expect(monthsWith(bill, YEAR_OF_MONTHS.slice(0, 6))).toStrictEqual([
      '2026-01',
      '2026-02',
      '2026-03',
    ]);
  });
});
