import type {
  Bill,
  BillCalendarInput,
  BillEntry,
  BillId,
  BillIdInput,
  BillPeriod,
  CreateBillInput,
  EarlierUnpaidInput,
  MarkPaidInput,
  Payment,
  UndoPaidInput,
  UpdateBillInput,
} from '@personalkanban/shared';
import { entriesInMonth, unpaidEntriesBefore } from './bill-calendar';
import { dueDatesInMonth, monthOf } from './bill-schedule';
import type { BillDeps } from './deps';
import { NotFoundError, ValidationError } from './errors';

export function createBillService(deps: BillDeps) {
  /** Makes an operation wait for the writes before it, as in `createWorkItemService`. */
  function oneAtATime<Input, Result>(operation: (input: Input) => Promise<Result>) {
    return (input: Input) => deps.writes(() => operation(input));
  }

  async function findExisting(id: BillId): Promise<Bill> {
    const existing = await deps.bills.get(id);
    if (existing === undefined) {
      throw new NotFoundError('Bill', id);
    }
    return existing;
  }

  /** A payment covers a time the bill is due, and nothing else: not a month it skips, nor a day of the week. */
  function refuseUnduePeriod(bill: Bill, period: BillPeriod): void {
    const due = dueDatesInMonth(bill, monthOf(period)).some((each) => each.period === period);
    if (!due) {
      throw new ValidationError(`${bill.name} is not due for ${period}`);
    }
  }

  /** By name, so a list of them reads the same everywhere. */
  async function listBills(): Promise<Bill[]> {
    const bills = await deps.bills.list();
    return bills.toSorted((a, b) => a.name.localeCompare(b.name));
  }

  async function createBill(input: CreateBillInput): Promise<Bill> {
    const bill: Bill = { ...input, id: deps.newBillId() };
    await deps.bills.save(bill);
    return bill;
  }

  /**
   * Replaces the bill's fields. Its payments stay, and each still counts for its period, so a month that was
   * paid stays paid when the day changes. A payment for a period the bill no longer has is kept and not shown.
   */
  async function updateBill(input: UpdateBillInput): Promise<Bill> {
    await findExisting(input.id);
    await deps.bills.save(input);
    return input;
  }

  /** Removes a bill and its payments, and returns it as it was. */
  async function deleteBill(input: BillIdInput): Promise<Bill> {
    const existing = await findExisting(input.id);
    // The bill first: a payment left with no bill is never shown, but a bill that lost its payments would
    // show what was paid as unpaid.
    await deps.bills.delete(existing.id);
    await deps.payments.deleteForBill(existing.id);
    return existing;
  }

  /** Paying a period that is already paid replaces the payment, which is how the amount is corrected. */
  async function markPaid(input: MarkPaidInput): Promise<Payment> {
    const bill = await findExisting(input.billId);
    refuseUnduePeriod(bill, input.period);
    await deps.payments.save(input);
    return input;
  }

  /** Does nothing when the period was not paid, so a second click does no harm. */
  async function undoPaid(input: UndoPaidInput): Promise<void> {
    await findExisting(input.billId);
    await deps.payments.delete(input.billId, input.period);
  }

  /** Every time a bill is due in the month, with whether each is paid. */
  async function getCalendar(input: BillCalendarInput): Promise<BillEntry[]> {
    const [bills, payments] = await Promise.all([deps.bills.list(), deps.payments.list()]);
    return entriesInMonth(bills, payments, input.month, input.today);
  }

  /** Unpaid bills from before the month `today` is in, oldest first. */
  async function listEarlierUnpaid(input: EarlierUnpaidInput): Promise<BillEntry[]> {
    const [bills, payments] = await Promise.all([deps.bills.list(), deps.payments.list()]);
    return unpaidEntriesBefore(bills, payments, monthOf(input.today), input.today);
  }

  return {
    listBills,
    getCalendar,
    listEarlierUnpaid,
    createBill: oneAtATime(createBill),
    updateBill: oneAtATime(updateBill),
    deleteBill: oneAtATime(deleteBill),
    markPaid: oneAtATime(markPaid),
    undoPaid: oneAtATime(undoPaid),
  };
}

export type BillService = ReturnType<typeof createBillService>;
