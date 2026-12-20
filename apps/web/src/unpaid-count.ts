import type { BillEntry } from '@personalkanban/shared';

/** How many of the entries are still to pay. Paid ones are left out, and late ones are in. */
export function countUnpaid(entries: readonly BillEntry[]): number {
  return entries.filter((entry) => entry.status !== 'paid').length;
}
