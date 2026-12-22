import {
  BILL_NAME_MAX_LENGTH,
  BILL_NOTES_MAX_LENGTH,
  CreateBillInputSchema,
  type Bill,
  type BillDue,
  type CreateBillInput,
} from '@personalkanban/shared';
import { centsToText, parseAmount } from './money';

/** Everything the form holds as text, which is what its boxes can hold. */
export interface BillFormValues {
  name: string;
  /** Dollars, such as `12.50`. Empty when the amount is not known. */
  amount: string;
  notes: string;
  frequency: string;
  /** For a bill that is not weekly: `day` for a date, or `week` for a week of the month. */
  dueMode: string;
  day: string;
  /** `1` to `4` or `last`. */
  week: string;
  /** `0` for Sunday to `6`. */
  weekday: string;
  /** `YYYY-MM`, as a month box gives it. */
  firstMonth: string;
  /** Empty when the bill does not end. */
  lastMonth: string;
}

export type BillFormResult =
  { success: true; input: CreateBillInput } | { success: false; message: string };

/** The form for a new bill: monthly, on the 1st, from the given month. */
export function emptyBillForm(firstMonth: string): BillFormValues {
  return {
    name: '',
    amount: '',
    notes: '',
    frequency: 'monthly',
    dueMode: 'day',
    day: '1',
    week: '1',
    weekday: '1',
    firstMonth,
    lastMonth: '',
  };
}

/** The form for a bill that is being changed. */
export function billFormValues(bill: Bill): BillFormValues {
  const values = { ...emptyBillForm(bill.firstMonth), lastMonth: bill.lastMonth ?? '' };
  return {
    ...values,
    name: bill.name,
    amount: centsToText(bill.amountCents),
    notes: bill.notes,
    frequency: bill.frequency,
    ...dueValues(bill.due),
  };
}

function dueValues(due: BillDue): Partial<BillFormValues> {
  switch (due.kind) {
    case 'day':
      return { dueMode: 'day', day: String(due.day) };
    case 'week':
      return { dueMode: 'week', week: String(due.week) };
    case 'weekday':
      return { weekday: String(due.weekday) };
  }
}

/** What the boxes say about when it is due, as the schema describes it. A weekly bill goes by weekday. */
function dueFrom(values: BillFormValues): unknown {
  if (values.frequency === 'weekly') {
    return { kind: 'weekday', weekday: Number(values.weekday) };
  }
  if (values.dueMode === 'week') {
    return { kind: 'week', week: values.week === 'last' ? 'last' : Number(values.week) };
  }
  return { kind: 'day', day: Number(values.day) };
}

const NAME_REQUIRED_MESSAGE = 'Enter a name';
const NAME_TOO_LONG_MESSAGE = `Name must be ${String(BILL_NAME_MAX_LENGTH)} characters or fewer`;
const AMOUNT_INVALID_MESSAGE = 'Enter an amount such as 12.50, or leave it empty';
const FREQUENCY_INVALID_MESSAGE = 'Choose how often it repeats';
const DAY_INVALID_MESSAGE = 'Enter a day of the month from 1 to 31';
const DUE_INVALID_MESSAGE = 'Choose when it is due';
const FIRST_MONTH_INVALID_MESSAGE = 'Choose the first month';
const LAST_MONTH_INVALID_MESSAGE = 'Choose the last month, or leave it empty';
const LAST_MONTH_EARLY_MESSAGE = 'The last month cannot be before the first';
const NOTES_TOO_LONG_MESSAGE = `Notes must be ${String(BILL_NOTES_MAX_LENGTH)} characters or fewer`;

// The schema in `shared` owns the rules; this only turns its failure into one message for the form.
export function parseBillForm(values: BillFormValues): BillFormResult {
  const amount = parseAmount(values.amount);
  if (!amount.success) {
    return { success: false, message: AMOUNT_INVALID_MESSAGE };
  }

  const parsed = CreateBillInputSchema.safeParse({
    name: values.name,
    amountCents: amount.cents,
    notes: values.notes,
    frequency: values.frequency,
    due: dueFrom(values),
    firstMonth: values.firstMonth,
    lastMonth: values.lastMonth === '' ? null : values.lastMonth,
  });
  if (parsed.success) {
    return { success: true, input: parsed.data };
  }

  // The first problem in the order of the form.
  const failedAt = (field: string) => parsed.error.issues.find((issue) => issue.path[0] === field);
  const nameIssue = failedAt('name');
  if (nameIssue) {
    const message = nameIssue.code === 'too_big' ? NAME_TOO_LONG_MESSAGE : NAME_REQUIRED_MESSAGE;
    return { success: false, message };
  }
  // The amount was checked above, so what can be wrong here is a number that is too large.
  if (failedAt('amountCents')) {
    return { success: false, message: AMOUNT_INVALID_MESSAGE };
  }
  if (failedAt('frequency')) {
    return { success: false, message: FREQUENCY_INVALID_MESSAGE };
  }
  const dueIssue = failedAt('due');
  if (dueIssue) {
    const message = dueIssue.path[1] === 'day' ? DAY_INVALID_MESSAGE : DUE_INVALID_MESSAGE;
    return { success: false, message };
  }
  if (failedAt('firstMonth')) {
    return { success: false, message: FIRST_MONTH_INVALID_MESSAGE };
  }
  const lastMonthIssue = failedAt('lastMonth');
  if (lastMonthIssue) {
    const message =
      lastMonthIssue.code === 'custom' ? LAST_MONTH_EARLY_MESSAGE : LAST_MONTH_INVALID_MESSAGE;
    return { success: false, message };
  }
  return { success: false, message: NOTES_TOO_LONG_MESSAGE };
}
