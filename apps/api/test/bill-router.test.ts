import { BillEntrySchema, BillSchema, type Bill } from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import * as th from './test-fixtures';

const RENT = {
  name: 'Rent',
  amountCents: 120_000,
  notes: '',
  frequency: 'monthly',
  due: { kind: 'day', day: 15 },
  firstMonth: '2026-12',
  lastMonth: null,
};
const TODAY = '2026-12-17';

describe('bill router', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    ({ app } = await th.makeTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  function mutate(name: string, payload: object) {
    const url = `/trpc/bill.${name}`;
    return app.inject({ method: 'POST', url, payload, cookies: th.SIGNED_IN });
  }

  function query(name: string, input?: object) {
    const params = input === undefined ? '' : `?input=${encodeURIComponent(JSON.stringify(input))}`;
    return app.inject({ method: 'GET', url: `/trpc/bill.${name}${params}`, cookies: th.SIGNED_IN });
  }

  async function create(overrides: object = {}): Promise<Bill> {
    const res = await mutate('create', { ...RENT, ...overrides });
    expect(res.statusCode).toBe(200);
    return BillSchema.parse(th.resultData(res));
  }

  async function calendar(month = '2026-12') {
    const res = await query('calendar', { month, today: TODAY });
    expect(res.statusCode).toBe(200);
    return z.array(BillEntrySchema).parse(th.resultData(res));
  }

  it('creates, changes and deletes a bill', async () => {
    const created = await create();

    const updated = await mutate('update', { ...created, name: 'Mortgage' });
    const listed = await query('list');
    const deleted = await mutate('delete', { id: created.id });
    const afterDelete = await query('list');

    expect(updated.statusCode).toBe(200);
    expect(th.resultData(listed)).toStrictEqual([{ ...created, name: 'Mortgage' }]);
    expect(deleted.statusCode).toBe(200);
    expect(th.resultData(afterDelete)).toStrictEqual([]);
  });

  it('marks a bill paid on the calendar, and undoes it', async () => {
    const bill = await create();

    const marked = await mutate('markPaid', {
      billId: bill.id,
      period: '2026-12',
      paidOn: '2026-12-10',
      amountCents: 119_500,
    });
    const afterMark = await calendar();
    const undone = await mutate('undoPaid', { billId: bill.id, period: '2026-12' });
    const afterUndo = await calendar();

    expect(marked.statusCode).toBe(200);
    expect(afterMark.map((entry) => [entry.status, entry.payment?.amountCents])).toStrictEqual([
      ['paid', 119_500],
    ]);
    expect(undone.statusCode).toBe(200);
    expect(afterUndo.map((entry) => [entry.status, entry.payment])).toStrictEqual([['late', null]]);
  });

  it('lists the unpaid bills of earlier months', async () => {
    await create({ firstMonth: '2026-10' });

    const res = await query('earlierUnpaid', { today: TODAY });

    const periods = z
      .array(BillEntrySchema)
      .parse(th.resultData(res))
      .map((entry) => entry.period);
    expect(periods).toStrictEqual(['2026-10', '2026-11']);
  });

  it.each([
    { name: 'a blank name', sent: { name: ' ' }, path: ['name'] },
    { name: 'a decimal amount', sent: { amountCents: 10.5 }, path: ['amountCents'] },
    { name: 'a weekly bill due on a day', sent: { frequency: 'weekly' }, path: ['due'] },
    { name: 'a last month before the first', sent: { lastMonth: '2026-01' }, path: ['lastMonth'] },
  ])('refuses $name with 400', async ({ sent, path }) => {
    const res = await mutate('create', { ...RENT, ...sent });

    expect(res.statusCode).toBe(400);
    expect(th.validationIssues(res).map((issue) => issue.path)).toStrictEqual([path]);
  });

  it('refuses a payment for a month the bill is not due with 400', async () => {
    const bill = await create();

    const res = await mutate('markPaid', {
      billId: bill.id,
      period: '2026-11',
      paidOn: '2026-12-10',
    });

    expect(res.statusCode).toBe(400);
  });

  it.each([
    { name: 'update', payload: { ...RENT, id: 'unknown' } },
    { name: 'delete', payload: { id: 'unknown' } },
    {
      name: 'markPaid',
      payload: { billId: 'unknown', period: '2026-12', paidOn: '2026-12-10' },
    },
    { name: 'undoPaid', payload: { billId: 'unknown', period: '2026-12' } },
  ])('answers an unknown bill in $name with 404', async ({ name, payload }) => {
    const res = await mutate(name, payload);

    expect(res.statusCode).toBe(404);
  });
});
