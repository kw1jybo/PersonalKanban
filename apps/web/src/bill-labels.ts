import type { Bill, BillDue, BillFrequency, BillStatus } from '@personalkanban/shared';
import { WEEKDAY_NAMES } from './bill-dates';

export const FREQUENCY_LABELS: Record<BillFrequency, string> = {
  once: 'Once',
  weekly: 'Every week',
  monthly: 'Every month',
  quarterly: 'Every 3 months',
  yearly: 'Every year',
};

/** The mark on the calendar and its words, so that a status is never shown by shape or colour alone. */
export const STATUS_LABELS: Record<BillStatus, { symbol: string; label: string }> = {
  paid: { symbol: '✓', label: 'Paid' },
  late: { symbol: '!', label: 'Late' },
  upcoming: { symbol: '○', label: 'Not yet due' },
};

/** 1 is `1st`, 2 is `2nd`, 11 is `11th`, 22 is `22nd`. */
export function ordinal(value: number): string {
  const lastTwo = value % 100;
  if (lastTwo >= 11 && lastTwo <= 13) {
    return `${String(value)}th`;
  }
  const suffixes: Record<number, string> = { 1: 'st', 2: 'nd', 3: 'rd' };
  return `${String(value)}${suffixes[value % 10] ?? 'th'}`;
}

function describeDue(due: BillDue): string {
  switch (due.kind) {
    case 'day':
      return `on the ${ordinal(due.day)}`;
    case 'week':
      return due.week === 'last' ? 'in the last week' : `in the ${ordinal(due.week)} week`;
    case 'weekday':
      return `on ${WEEKDAY_NAMES[due.weekday] ?? ''}s`;
  }
}

/** Such as `Every month, on the 15th`. */
export function describeSchedule(bill: Pick<Bill, 'frequency' | 'due'>): string {
  return `${FREQUENCY_LABELS[bill.frequency]}, ${describeDue(bill.due)}`;
}
