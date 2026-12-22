import {
  BillCalendarInputSchema,
  BillEntrySchema,
  BillIdInputSchema,
  BillSchema,
  CreateBillInputSchema,
  EarlierUnpaidInputSchema,
  MarkPaidInputSchema,
  PaymentSchema,
  UndoPaidInputSchema,
  UpdateBillInputSchema,
} from '@personalkanban/shared';
import { z } from 'zod';
import { protectedProcedure, router } from './trpc';

export const billRouter = router({
  list: protectedProcedure.output(z.array(BillSchema)).query(({ ctx }) => ctx.bills.listBills()),
  calendar: protectedProcedure
    .input(BillCalendarInputSchema)
    .output(z.array(BillEntrySchema))
    .query(({ ctx, input }) => ctx.bills.getCalendar(input)),
  earlierUnpaid: protectedProcedure
    .input(EarlierUnpaidInputSchema)
    .output(z.array(BillEntrySchema))
    .query(({ ctx, input }) => ctx.bills.listEarlierUnpaid(input)),
  create: protectedProcedure
    .input(CreateBillInputSchema)
    .output(BillSchema)
    .mutation(({ ctx, input }) => ctx.bills.createBill(input)),
  update: protectedProcedure
    .input(UpdateBillInputSchema)
    .output(BillSchema)
    .mutation(({ ctx, input }) => ctx.bills.updateBill(input)),
  delete: protectedProcedure
    .input(BillIdInputSchema)
    .output(BillSchema)
    .mutation(({ ctx, input }) => ctx.bills.deleteBill(input)),
  markPaid: protectedProcedure
    .input(MarkPaidInputSchema)
    .output(PaymentSchema)
    .mutation(({ ctx, input }) => ctx.bills.markPaid(input)),
  undoPaid: protectedProcedure
    .input(UndoPaidInputSchema)
    .output(z.void())
    .mutation(({ ctx, input }) => ctx.bills.undoPaid(input)),
});
