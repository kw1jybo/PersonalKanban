import type { Bill, BillPeriod, BillWeek, IsoDate, Month, Weekday } from '@personalkanban/shared';
import { assertNever } from '@personalkanban/shared';

/*
 * When a bill is due. Plain functions with no storage and no clock: `today` is always passed in, so a test says
 * what day it is and nothing waits on it.
 *
 * Dates are `YYYY-MM-DD` text and months `YYYY-MM`, with no time. The sums use `Date.UTC`, never the local time
 * of `new Date()`, so no time zone can move a bill to another day.
 */

/** One time a bill is due: the period a payment would cover, and the day it sits on. */
export interface DueDate {
  period: BillPeriod;
  dueOn: IsoDate;
}

const DAYS_IN_WEEK = 7;
const MONTHS_IN_YEAR = 12;
const MONTHS_IN_QUARTER = 3;

function yearOf(month: Month): number {
  return Number(month.slice(0, 4));
}

/** 1 for January. */
function monthNumberOf(month: Month): number {
  return Number(month.slice(5, 7));
}

function formatMonth(year: number, monthNumber: number): Month {
  return `${String(year).padStart(4, '0')}-${String(monthNumber).padStart(2, '0')}`;
}

function formatDate(month: Month, day: number): IsoDate {
  return `${month}-${String(day).padStart(2, '0')}`;
}

export function daysInMonth(month: Month): number {
  // Day 0 of the next month is the last day of this one.
  return new Date(Date.UTC(yearOf(month), monthNumberOf(month), 0)).getUTCDate();
}

/** The day of the week the month starts on, with Sunday as 0. */
export function weekdayOfFirst(month: Month): Weekday {
  return new Date(Date.UTC(yearOf(month), monthNumberOf(month) - 1, 1)).getUTCDay();
}

/** The month a date is in. */
export function monthOf(date: IsoDate): Month {
  return date.slice(0, 7);
}

/** The month this many months after `month`, or before it when the number is negative. */
export function addMonths(month: Month, count: number): Month {
  const index = yearOf(month) * MONTHS_IN_YEAR + (monthNumberOf(month) - 1) + count;
  return formatMonth(Math.floor(index / MONTHS_IN_YEAR), (index % MONTHS_IN_YEAR) + 1);
}

/** How many months from `from` to `to`: negative when `to` is earlier. */
function monthsBetween(from: Month, to: Month): number {
  const index = (month: Month) => yearOf(month) * MONTHS_IN_YEAR + monthNumberOf(month);
  return index(to) - index(from);
}

/** A bill is late from the day after it is due. */
export function isLate(dueOn: IsoDate, today: IsoDate): boolean {
  // `YYYY-MM-DD` text sorts in date order.
  return today > dueOn;
}

/**
 * The last day of a week of the month, which is the day a bill due that week sits on. Weeks are calendar
 * rows, Sunday to Saturday, and the partial row at the start of the month is the 1st:
 *
 *     last day of week n = min(days, n * 7 - weekday of the 1st)
 *
 * The "last" week ends with the month.
 */
function lastDayOfWeek(month: Month, week: BillWeek): number {
  const days = daysInMonth(month);
  if (week === 'last') {
    return days;
  }
  return Math.min(days, week * DAYS_IN_WEEK - weekdayOfFirst(month));
}

/** Whether the bill applies in this month at all, before saying on which days. */
function fallsInMonth(bill: Bill, month: Month): boolean {
  const monthsIn = monthsBetween(bill.firstMonth, month);
  if (monthsIn < 0 || (bill.lastMonth !== null && month > bill.lastMonth)) {
    return false;
  }
  switch (bill.frequency) {
    case 'once':
      return monthsIn === 0;
    case 'weekly':
    case 'monthly':
      return true;
    case 'quarterly':
      return monthsIn % MONTHS_IN_QUARTER === 0;
    case 'yearly':
      return monthsIn % MONTHS_IN_YEAR === 0;
    default:
      return assertNever(bill.frequency);
  }
}

/**
 * Each time the bill is due in the month, in date order. Most bills are due once, and a weekly bill every week.
 *
 * - A day of the month is that day, or the last day when the month is shorter: a bill on the 31st is due on
 *   28 February.
 * - A week of the month sits on the last day of that week.
 * - A day of the week is every date in the month that falls on it.
 *
 * A payment covers the month, or the date for a weekly bill.
 */
export function dueDatesInMonth(bill: Bill, month: Month): DueDate[] {
  if (!fallsInMonth(bill, month)) {
    return [];
  }
  const { due } = bill;
  switch (due.kind) {
    case 'day':
      return [{ period: month, dueOn: formatDate(month, Math.min(due.day, daysInMonth(month))) }];
    case 'week':
      return [{ period: month, dueOn: formatDate(month, lastDayOfWeek(month, due.week)) }];
    case 'weekday': {
      const first = weekdayOfFirst(month);
      const dates: DueDate[] = [];
      for (let day = 1; day <= daysInMonth(month); day += 1) {
        if ((first + day - 1) % DAYS_IN_WEEK === due.weekday) {
          const dueOn = formatDate(month, day);
          dates.push({ period: dueOn, dueOn });
        }
      }
      return dates;
    }
    default:
      return assertNever(due);
  }
}
