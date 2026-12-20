import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SESSION_COOKIE } from '../src/fastify-context';
import { appRouter } from '../src/router';
import * as th from './test-fixtures';

// Every procedure of the router, by name, so a new one cannot be left open without failing here.
const PROCEDURES = Object.keys(appRouter._def.procedures)
  .filter(
    (path) =>
      path.startsWith('workItem.') || path.startsWith('category.') || path.startsWith('bill.'),
  )
  .toSorted();

const QUERIES = [
  'bill.calendar',
  'bill.earlierUnpaid',
  'bill.list',
  'category.list',
  'workItem.archived',
  'workItem.board',
];

describe('board routers - signed out', () => {
  let app: FastifyInstance;
  let setAuthNow: (date: Date) => void;

  beforeEach(async () => {
    ({ app, setAuthNow } = await th.makeTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  function call(path: string, cookies: Record<string, string> = {}) {
    return QUERIES.includes(path)
      ? app.inject({ method: 'GET', url: `/trpc/${path}`, cookies })
      : app.inject({ method: 'POST', url: `/trpc/${path}`, cookies, payload: {} });
  }

  it('covers every board procedure', () => {
    expect(PROCEDURES).toEqual([
      'bill.calendar',
      'bill.create',
      'bill.delete',
      'bill.earlierUnpaid',
      'bill.list',
      'bill.markPaid',
      'bill.undoPaid',
      'bill.update',
      'category.create',
      'category.delete',
      'category.list',
      'category.update',
      'workItem.archive',
      'workItem.archived',
      'workItem.board',
      'workItem.create',
      'workItem.delete',
      'workItem.move',
      'workItem.restore',
      'workItem.update',
    ]);
  });

  // The mutations are sent an empty input: the answer is 401, not 400, so nothing was looked at.
  it.each(PROCEDURES)('refuses %s with 401', async (path) => {
    const res = await call(path);

    expect(res.statusCode).toBe(401);
  });

  it('stores nothing from a refused create', async () => {
    await app.inject({
      method: 'POST',
      url: '/trpc/workItem.create',
      payload: { title: 'Sneaky' },
    });

    await th.expectEmptyBoard(app);
  });

  it('refuses a made-up token', async () => {
    const res = await call('workItem.board', { [SESSION_COOKIE]: 'made-up' });

    expect(res.statusCode).toBe(401);
  });

  it('refuses a session that has signed out', async () => {
    await app.inject({
      method: 'POST',
      url: '/trpc/auth.logout',
      cookies: th.SIGNED_IN,
      payload: {},
    });

    const res = await call('workItem.board', th.SIGNED_IN);

    expect(res.statusCode).toBe(401);
  });

  it('refuses a session that has expired', async () => {
    setAuthNow(new Date('2026-03-01T00:00:00.000Z'));

    const res = await call('workItem.board', th.SIGNED_IN);

    expect(res.statusCode).toBe(401);
  });
});
