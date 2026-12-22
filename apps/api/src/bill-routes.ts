import {
  BillCalendarInputSchema,
  BillEntrySchema,
  BillIdSchema,
  BillPeriodSchema,
  BillSchema,
  CreateBillInputSchema,
  EarlierUnpaidInputSchema,
  MarkPaidInputSchema,
  PaymentSchema,
} from '@personalkanban/shared';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { requireUser } from './auth-routes';
import type { ContextServices } from './fastify-context';
import { ApiErrorSchema } from './rest-errors';

const BillParamsSchema = z.object({ id: BillIdSchema });
const PaymentParamsSchema = z.object({ id: BillIdSchema, period: BillPeriodSchema });

// The bill and period arrive in the address, so the body is the shared input without them.
const MarkPaidBodySchema = MarkPaidInputSchema.omit({ billId: true, period: true });

// What the description lists for each kind of route, besides success.
const SIGNED_IN_ERRORS = { 401: ApiErrorSchema };
const BODY_ERRORS = { 400: ApiErrorSchema, 401: ApiErrorSchema };
const MISSING_ERRORS = { 401: ApiErrorSchema, 404: ApiErrorSchema };

/** The bills and what has been paid. Every route here needs a signed-in user. */
export const billRoutes: FastifyPluginCallbackZod<ContextServices> = (
  app,
  { auth, bills },
  done,
) => {
  // Before the body is read, as in `workItemRoutes`.
  app.addHook('onRequest', async (request, reply) => {
    await requireUser(auth, request, reply);
  });

  app.get(
    '/bills',
    {
      schema: {
        summary: 'The bills, by name',
        response: { 200: z.array(BillSchema), ...SIGNED_IN_ERRORS },
      },
    },
    () => bills.listBills(),
  );

  app.get(
    '/bills/calendar',
    {
      schema: {
        summary: 'Every time a bill is due in a month, and whether each is paid',
        description:
          "`today` is the browser's date, `YYYY-MM-DD`: a bill is late from the day after it is due.",
        querystring: BillCalendarInputSchema,
        response: { 200: z.array(BillEntrySchema), ...BODY_ERRORS },
      },
    },
    (request) => bills.getCalendar(request.query),
  );

  app.get(
    '/bills/earlier-unpaid',
    {
      schema: {
        summary: 'Unpaid bills from before the month `today` is in, oldest first',
        querystring: EarlierUnpaidInputSchema,
        response: { 200: z.array(BillEntrySchema), ...BODY_ERRORS },
      },
    },
    (request) => bills.listEarlierUnpaid(request.query),
  );

  app.post(
    '/bills',
    {
      schema: {
        summary: 'Create a bill',
        body: CreateBillInputSchema,
        response: { 201: BillSchema, ...BODY_ERRORS },
      },
    },
    async (request, reply) => reply.status(201).send(await bills.createBill(request.body)),
  );

  app.put(
    '/bills/:id',
    {
      schema: {
        summary: 'Replace the fields of a bill',
        description: 'Every field is sent. Its payments stay.',
        params: BillParamsSchema,
        body: CreateBillInputSchema,
        response: { 200: BillSchema, ...BODY_ERRORS, 404: ApiErrorSchema },
      },
    },
    (request) => bills.updateBill({ ...request.body, id: request.params.id }),
  );

  app.delete(
    '/bills/:id',
    {
      schema: {
        summary: 'Remove a bill and its payments',
        params: BillParamsSchema,
        response: { 204: z.undefined(), ...MISSING_ERRORS },
      },
    },
    async (request, reply) => {
      await bills.deleteBill(request.params);
      return reply.status(204).send();
    },
  );

  app.put(
    '/bills/:id/payments/:period',
    {
      schema: {
        summary: 'Mark a bill as paid for a period',
        description:
          'The period is the month, `YYYY-MM`, or for a weekly bill the date, `YYYY-MM-DD`. Marking a paid ' +
          'period again replaces the payment.',
        params: PaymentParamsSchema,
        body: MarkPaidBodySchema,
        response: { 200: PaymentSchema, ...BODY_ERRORS, 404: ApiErrorSchema },
      },
    },
    (request) =>
      bills.markPaid({
        ...request.body,
        billId: request.params.id,
        period: request.params.period,
      }),
  );

  app.delete(
    '/bills/:id/payments/:period',
    {
      schema: {
        summary: 'Undo a payment',
        description: 'Does nothing when the period was not paid.',
        params: PaymentParamsSchema,
        response: { 204: z.undefined(), ...MISSING_ERRORS },
      },
    },
    async (request, reply) => {
      await bills.undoPaid({ billId: request.params.id, period: request.params.period });
      return reply.status(204).send();
    },
  );

  done();
};
