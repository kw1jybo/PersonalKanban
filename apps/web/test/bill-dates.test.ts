import { describe, expect, it } from 'vitest';
import {
  dateLabel,
  dayOfMonth,
  monthGrid,
  monthLabel,
  periodLabel,
  todayOf,
} from '../src/bill-dates';

describe('todayOf', () => {
  it('is the day on the clock of the person, not the day in UTC', () => {
    // Late on the 31st in the local time zone, however the clock is set.
    const lateNewYearsEve = new Date(2026, 11, 31, 23, 30);

    expect(todayOf(lateNewYearsEve)).toBe('2026-12-31');
  });

  it('pads the month and the day', () => {
    expect(todayOf(new Date(2026, 0, 5, 12))).toBe('2026-01-05');
  });
});

describe('labels', () => {
  it('names a month', () => {
    expect(monthLabel('2026-12')).toBe('December 2026');
  });

  it('names a day with its weekday', () => {
    expect(dateLabel('2026-12-18')).toBe('Fri, Dec 18');
  });

  it('names a period by its month or its day', () => {
    expect([periodLabel('2026-12'), periodLabel('2026-12-04')]).toStrictEqual([
      'December 2026',
      'Fri, Dec 4',
    ]);
  });

  it('gives the day of the month without a zero', () => {
    expect(dayOfMonth('2026-12-05')).toBe(5);
  });
});

describe('monthGrid', () => {
  it('starts on Sunday and pads the days of the other months with null', () => {
    // December 2026 starts on a Tuesday and ends on a Thursday.
    const grid = monthGrid('2026-12');

    expect(grid[0]).toStrictEqual([
      null,
      null,
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
    ]);
    expect(grid.at(-1)).toStrictEqual([
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      null,
      null,
    ]);
  });

  it.each([
    { month: '2026-12', rows: 5 },
    { month: '2026-02', rows: 4 },
    { month: '2027-02', rows: 5 },
    { month: '2026-08', rows: 6 },
  ])('has $rows rows for $month, each of seven cells', ({ month, rows }) => {
    const grid = monthGrid(month);

    expect(grid).toHaveLength(rows);
    expect(grid.every((row) => row.length === 7)).toBe(true);
  });

  it('holds every day of the month once, in order', () => {
    const days = monthGrid('2028-02')
      .flat()
      .filter((cell) => cell !== null);

    expect(days).toHaveLength(29);
    expect(days[0]).toBe('2028-02-01');
    expect(days.at(-1)).toBe('2028-02-29');
  });
});
