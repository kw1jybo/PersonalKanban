import { daysInMonth, weekdayOfFirst } from '@personalkanban/core';
import type { IsoDate, Month } from '@personalkanban/shared';

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const DAYS_IN_WEEK = 7;

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * The day it is for the person at the screen, as `YYYY-MM-DD`. The browser's own clock is what says when a
 * bill is late, so the server's time zone cannot move a bill to another day.
 */
export function todayOf(now: Date): IsoDate {
  return `${String(now.getFullYear())}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
}

/** A date or a month as a point in time at UTC, so that reading it back in UTC gives the same day. */
function atUtc(text: string): Date {
  return new Date(`${text.length === 7 ? `${text}-01` : text}T00:00:00Z`);
}

/** Such as `December 2026`. */
export function monthLabel(month: Month): string {
  return atUtc(month).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Such as `Fri, Dec 18`. */
export function dateLabel(date: IsoDate): string {
  return atUtc(date).toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

/** What a payment covers, said for a person: a month, or for a weekly bill the day. */
export function periodLabel(period: string): string {
  return period.length === 7 ? monthLabel(period) : dateLabel(period);
}

/** The day of the month, without its zero: `2026-12-05` is 5. */
export function dayOfMonth(date: IsoDate): number {
  return Number(date.slice(8, 10));
}

/**
 * The month as calendar rows, Sunday first. Each row has seven cells, and a cell is a date or `null` for a
 * day that belongs to the month before or after.
 */
export function monthGrid(month: Month): (IsoDate | null)[][] {
  const cells: (IsoDate | null)[] = Array.from({ length: weekdayOfFirst(month) }, () => null);
  for (let day = 1; day <= daysInMonth(month); day += 1) {
    cells.push(`${month}-${twoDigits(day)}`);
  }
  while (cells.length % DAYS_IN_WEEK !== 0) {
    cells.push(null);
  }

  const rows: (IsoDate | null)[][] = [];
  for (let start = 0; start < cells.length; start += DAYS_IN_WEEK) {
    rows.push(cells.slice(start, start + DAYS_IN_WEEK));
  }
  return rows;
}
