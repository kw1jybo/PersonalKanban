import { BillSchema, type Bill } from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as th from './test-fixtures';

const RENT = {
  name: 'Rent',
  amountCents: null,
  notes: '',
  frequency: 'monthly',
  due: { kind: 'day', day: 15 },
  firstMonth: '2026-12',
  lastMonth: null,
};

describe('REST API - bills', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    ({ app } = await th.makeTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  function send(method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) {
    const request = { method, url, cookies: th.SIGNED_IN };
    return app.inject(payload === undefined ? request : { ...request, payload });
  }

  async function create(overrides: object = {}): Promise<Bill> {
    const res = await send('POST', '/api/bills', { ...RENT, ...overrides });
    expect(res.statusCode).toBe(201);
    return BillSchema.parse(res.json());
  }

  it('creates a bill and lists it', async () => {
    const created = await create();

    const res = await send('GET', '/api/bills');

    expect(res.statusCode).toBe(200);
    expect(res.json()).toStrictEqual([created]);
  });

  it('replaces the fields of a bill', async () => {
    const created = await create();

    const res = await send('PUT', `/api/bills/${created.id}`, {
      ...RENT,
      name: 'Mortgage',
      due: { kind: 'week', week: 'last' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toStrictEqual({
      ...created,
      name: 'Mortgage',
      due: { kind: 'week', week: 'last' },
    });
  });

  it('deletes a bill', async () => {
    const created = await create();

    const res = await send('DELETE', `/api/bills/${created.id}`);
    const listed = await send('GET', '/api/bills');

    expect(res.statusCode).toBe(204);
    expect(listed.json()).toStrictEqual([]);
  });

  it('marks a bill paid, shows it on the calendar and undoes it', async () => {
    const created = await create();
    const url = `/api/bills/${created.id}/payments/2026-12`;
    const calendarUrl = '/api/bills/calendar?month=2026-12&today=2026-12-17';

    const marked = await send('PUT', url, { paidOn: '2026-12-10', amountCents: 5000 });
    const afterMark = await send('GET', calendarUrl);
    const undone = await send('DELETE', url);
    const afterUndo = await send('GET', calendarUrl);

    expect(marked.statusCode).toBe(200);
    expect(marked.json()).toStrictEqual({
      billId: created.id,
      period: '2026-12',
      paidOn: '2026-12-10',
      amountCents: 5000,
    });
    expect(afterMark.json<{ status: string }[]>().map((entry) => entry.status)).toStrictEqual([
      'paid',
    ]);
    expect(undone.statusCode).toBe(204);
    expect(afterUndo.json<{ status: string }[]>().map((entry) => entry.status)).toStrictEqual([
      'late',
    ]);
  });

  it('leaves the amount empty when none is sent', async () => {
    const created = await create();

    const res = await send('PUT', `/api/bills/${created.id}/payments/2026-12`, {
      paidOn: '2026-12-10',
    });

    expect(res.json()).toMatchObject({ amountCents: null });
  });

  it('lists the unpaid bills of earlier months', async () => {
    await create({ firstMonth: '2026-10' });

    const res = await send('GET', '/api/bills/earlier-unpaid?today=2026-12-17');

    const periods = res.json<{ period: string }[]>().map((entry) => entry.period);
    expect(periods).toStrictEqual(['2026-10', '2026-11']);
  });

  it('answers a weekly bill due on a day of the month with 400, naming the field', async () => {
    const res = await send('POST', '/api/bills', { ...RENT, frequency: 'weekly' });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ issues: [{ path: 'due' }] });
  });

  it('answers a payment for a month the bill is not due with 400', async () => {
    const created = await create();

    const res = await send('PUT', `/api/bills/${created.id}/payments/2026-11`, {
      paidOn: '2026-12-10',
    });

    expect(res.statusCode).toBe(400);
  });

  it('answers a calendar request with no month with 400', async () => {
    const res = await send('GET', '/api/bills/calendar?today=2026-12-17');

    expect(res.statusCode).toBe(400);
  });

  it.each([
    { name: 'replace', method: 'PUT' as const, url: '/api/bills/unknown', body: RENT },
    { name: 'delete', method: 'DELETE' as const, url: '/api/bills/unknown', body: undefined },
    {
      name: 'mark paid',
      method: 'PUT' as const,
      url: '/api/bills/unknown/payments/2026-12',
      body: { paidOn: '2026-12-10' },
    },
    {
      name: 'undo',
      method: 'DELETE' as const,
      url: '/api/bills/unknown/payments/2026-12',
      body: undefined,
    },
  ])('answers an unknown bill in $name with 404', async ({ method, url, body }) => {
    const res = await send(method, url, body);

    expect(res.statusCode).toBe(404);
  });
});
