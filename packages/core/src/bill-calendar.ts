import type { Bill, BillEntry, BillStatus, IsoDate, Month, Payment } from '@personalkanban/shared';
import { addMonths, dueDatesInMonth, isLate, type DueDate } from './bill-schedule';

/*
 * Which bills are due when, and whether each is paid. Still plain functions: the bills and payments are passed
 * in, so nothing here reads storage or a clock.
 */

function paymentKey(billId: string, period: string): string {
  return `${billId}|${period}`;
}

function statusOf(payment: Payment | null, dueOn: IsoDate, today: IsoDate): BillStatus {
  if (payment !== null) {
    return 'paid';
  }
  return isLate(dueOn, today) ? 'late' : 'upcoming';
}

function byDateThenName(a: BillEntry, b: BillEntry): number {
  return a.dueOn.localeCompare(b.dueOn) || a.bill.name.localeCompare(b.bill.name);
}

function makeEntries(
  bills: readonly Bill[],
  dueDatesOf: (bill: Bill) => DueDate[],
  payments: readonly Payment[],
  today: IsoDate,
): BillEntry[] {
  const paid = new Map(
    payments.map((payment) => [paymentKey(payment.billId, payment.period), payment]),
  );
  return bills
    .flatMap((bill) =>
      dueDatesOf(bill).map((due): BillEntry => {
        const payment = paid.get(paymentKey(bill.id, due.period)) ?? null;
        return {
          bill,
          period: due.period,
          dueOn: due.dueOn,
          status: statusOf(payment, due.dueOn, today),
          payment,
        };
      }),
    )
    .toSorted(byDateThenName);
}

/** Every time a bill is due in the month, paid or not, in date order. */
export function entriesInMonth(
  bills: readonly Bill[],
  payments: readonly Payment[],
  month: Month,
  today: IsoDate,
): BillEntry[] {
  return makeEntries(bills, (bill) => dueDatesInMonth(bill, month), payments, today);
}

/** Every unpaid time a bill was due before the month, oldest first. All of them are late. */
export function unpaidEntriesBefore(
  bills: readonly Bill[],
  payments: readonly Payment[],
  month: Month,
  today: IsoDate,
): BillEntry[] {
  const dueDatesBefore = (bill: Bill): DueDate[] => {
    const dueDates: DueDate[] = [];
    for (let each = bill.firstMonth; each < month; each = addMonths(each, 1)) {
      dueDates.push(...dueDatesInMonth(bill, each));
    }
    return dueDates;
  };
  return makeEntries(bills, dueDatesBefore, payments, today).filter(
    (entry) => entry.status !== 'paid',
  );
}
