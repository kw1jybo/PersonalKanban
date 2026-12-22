import { z } from 'zod';

export const BILL_NAME_MAX_LENGTH = 60;
export const BILL_NOTES_MAX_LENGTH = 1000;
/** Whole cents, so a bill of up to 100 million. A decimal amount would need rounding; cents never do. */
export const AMOUNT_CENTS_MAX = 10_000_000_000;

export const BillIdSchema = z.string().min(1).brand<'BillId'>();
export type BillId = z.infer<typeof BillIdSchema>;

export const BillNameSchema = z.string().trim().min(1).max(BILL_NAME_MAX_LENGTH);
export type BillName = z.infer<typeof BillNameSchema>;

export const BillNotesSchema = z.string().max(BILL_NOTES_MAX_LENGTH);
export type BillNotes = z.infer<typeof BillNotesSchema>;

export const AmountCentsSchema = z.int().min(0).max(AMOUNT_CENTS_MAX);
export type AmountCents = z.infer<typeof AmountCentsSchema>;

/**
 * A day with no time, such as `2026-12-19`, like `DateOnly` in C#. With no time there is no time zone to move
 * a bill to another day.
 */
export const IsoDateSchema = z.iso.date();
export type IsoDate = z.infer<typeof IsoDateSchema>;

/** A month, such as `2026-12`. */
export const MonthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use the form YYYY-MM');
export type Month = z.infer<typeof MonthSchema>;

export const BillFrequencySchema = z.enum(['once', 'weekly', 'monthly', 'quarterly', 'yearly']);
export type BillFrequency = z.infer<typeof BillFrequencySchema>;

/** The weeks of a month are calendar rows, Sunday to Saturday. The partial row that starts a month is the 1st. */
export const BillWeekSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal('last'),
]);
export type BillWeek = z.infer<typeof BillWeekSchema>;

/** Sunday is 0, as in `Date.getDay`. */
export const WeekdaySchema = z.int().min(0).max(6);
export type Weekday = z.infer<typeof WeekdaySchema>;

/** When a bill is due: on a day of the month, in a week of the month, or on a day of the week. */
export const BillDueSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('day'), day: z.int().min(1).max(31) }),
  z.object({ kind: z.literal('week'), week: BillWeekSchema }),
  z.object({ kind: z.literal('weekday'), weekday: WeekdaySchema }),
]);
export type BillDue = z.infer<typeof BillDueSchema>;

const BillFieldsSchema = z.object({
  name: BillNameSchema,
  amountCents: AmountCentsSchema.nullable(),
  notes: BillNotesSchema,
  frequency: BillFrequencySchema,
  due: BillDueSchema,
  firstMonth: MonthSchema,
  /** The last month it applies, so a finished bill keeps its history and stops appearing. */
  lastMonth: MonthSchema.nullable(),
});
type BillFields = z.infer<typeof BillFieldsSchema>;

/**
 * The two rules that tie fields together, so that no page or service has to check them again: a weekly
 * bill is due on a day of the week and no other bill is, and a bill does not end before it starts.
 * Months in the `YYYY-MM` form compare correctly as text.
 */
function withBillRules<Schema extends z.ZodType<BillFields>>(schema: Schema): Schema {
  return schema
    .refine((bill) => (bill.frequency === 'weekly') === (bill.due.kind === 'weekday'), {
      path: ['due'],
      message: 'A weekly bill is due on a day of the week, and no other bill is',
    })
    .refine((bill) => bill.lastMonth === null || bill.lastMonth >= bill.firstMonth, {
      path: ['lastMonth'],
      message: 'The last month cannot be before the first',
    });
}

export const BillSchema = withBillRules(BillFieldsSchema.extend({ id: BillIdSchema }));
export type Bill = z.infer<typeof BillSchema>;

export const CreateBillInputSchema = withBillRules(BillFieldsSchema);
export type CreateBillInput = z.infer<typeof CreateBillInputSchema>;

/** The whole bill: every field is sent, so the rules that tie fields together can be checked. */
export const UpdateBillInputSchema = BillSchema;
export type UpdateBillInput = Bill;

export const BillIdInputSchema = z.object({ id: BillIdSchema });
export type BillIdInput = z.infer<typeof BillIdInputSchema>;

/**
 * What a payment covers: the month, for a bill that is due once a month or less, and the date, for a weekly
 * bill. It is the period and not the exact due date, so that moving a bill from the 15th to the 20th does
 * not turn a month that was paid back into an unpaid one.
 */
export const BillPeriodSchema = z.union([MonthSchema, IsoDateSchema]);
export type BillPeriod = z.infer<typeof BillPeriodSchema>;

/** One row per bill and period. Paying a period again replaces the row. */
export const PaymentSchema = z.object({
  billId: BillIdSchema,
  period: BillPeriodSchema,
  /** The day it was marked as paid, from the browser's clock. */
  paidOn: IsoDateSchema,
  /** What was actually paid, or `null` when it was not typed. */
  amountCents: AmountCentsSchema.nullable(),
});
export type Payment = z.infer<typeof PaymentSchema>;

export const MarkPaidInputSchema = PaymentSchema.extend({
  amountCents: AmountCentsSchema.nullable().default(null),
});
export type MarkPaidInput = z.infer<typeof MarkPaidInputSchema>;

export const UndoPaidInputSchema = z.object({ billId: BillIdSchema, period: BillPeriodSchema });
export type UndoPaidInput = z.infer<typeof UndoPaidInputSchema>;

/** Paid, past its date and not paid, or not yet due. */
export const BillStatusSchema = z.enum(['paid', 'late', 'upcoming']);
export type BillStatus = z.infer<typeof BillStatusSchema>;

/** One time a bill is due: the bill, the day it sits on, and whether it is paid. */
export const BillEntrySchema = z.object({
  bill: BillSchema,
  period: BillPeriodSchema,
  dueOn: IsoDateSchema,
  status: BillStatusSchema,
  payment: PaymentSchema.nullable(),
});
export type BillEntry = z.infer<typeof BillEntrySchema>;

/** `today` comes from the browser, so that the server's time zone cannot move a bill to another day. */
export const BillCalendarInputSchema = z.object({ month: MonthSchema, today: IsoDateSchema });
export type BillCalendarInput = z.infer<typeof BillCalendarInputSchema>;

export const EarlierUnpaidInputSchema = z.object({ today: IsoDateSchema });
export type EarlierUnpaidInput = z.infer<typeof EarlierUnpaidInputSchema>;
