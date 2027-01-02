import { BoardSchema, CategorySchema, WorkItemSchema, type WorkItem } from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createAppServices, type AppServices } from '../src/composition';
import { SESSION_COOKIE } from '../src/fastify-context';
import { buildServer } from '../src/server';
import * as th from './test-fixtures';

// These run against real SQLite, because an in-memory repository cannot show what a database would do.

/** Each is short enough to be a category name too, unless it says otherwise. */
const HOSTILE_TEXT = [
  { name: 'SQL that ends the statement', text: "x'); DROP TABLE work_items; --" },
  { name: 'SQL that is always true', text: "' OR '1'='1" },
  { name: 'SQL with double quotes', text: '"; DELETE FROM users; --' },
  { name: 'a script tag', text: '<script>alert(1)</script>' },
  { name: 'an event handler', text: '<img src=x onerror=alert(1)>' },
  { name: 'template syntax', text: '{{7*7}} ${7*7} <%= 7 %>' },
  { name: 'a path out of the folder', text: '../../../etc/passwd' },
  { name: 'shell syntax', text: '$(rm -rf /) && `id`' },
  { name: 'format specifiers', text: '%s %n %x %_' },
  { name: 'backslashes', text: 'a\\\'b\\\\"c' },
  { name: 'a null character', text: 'before\u0000after' },
  { name: 'right-to-left override', text: 'safe\u202Egpj.exe' },
  { name: 'emoji and combining marks', text: '👨‍👩‍👧 Z͑ͫ̓a̴lgo' },
  { name: 'an object key', text: '__proto__' },
];

describe('hostile input', () => {
  let services: AppServices;
  let app: FastifyInstance;

  beforeEach(async () => {
    services = await createAppServices(':memory:');
    // The quick stand-in for sign-in: the real one is tried below, and is slow on purpose.
    const auth = th.makeTestAuth();
    await auth.setPassword(th.TEST_CREDENTIALS);
    await auth.login(th.TEST_CREDENTIALS, '127.0.0.1');
    app = await buildServer({
      logLevel: 'silent',
      services: { auth, workItems: services.workItems, categories: services.categories },
    });
  });

  afterEach(async () => {
    await app.close();
    await services.close();
  });

  function send(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object) {
    const request = { method, url, cookies: th.SIGNED_IN };
    return app.inject(payload === undefined ? request : { ...request, payload });
  }

  async function addItem(fields: object): Promise<WorkItem> {
    const res = await send('POST', '/api/items', fields);
    expect(res.statusCode).toBe(201);
    return WorkItemSchema.parse(res.json());
  }

  async function backlog(): Promise<WorkItem[]> {
    const res = await send('GET', '/api/board');
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('application/json');
    return BoardSchema.parse(res.json()).backlog;
  }

  describe('in text fields', () => {
    it.each(HOSTILE_TEXT)('keeps $name unchanged through REST', async ({ text }) => {
      const decoy = await addItem({ title: 'decoy' });

      const created = await addItem({ title: text, notes: text, assignedTo: text });

      expect(created).toMatchObject({ title: text, notes: text, assignedTo: text });
      expect(await backlog()).toStrictEqual([decoy, created]);
    });

    it.each(HOSTILE_TEXT)('keeps $name unchanged through tRPC', async ({ text }) => {
      const item = await addItem({ title: 'plain' });

      const updated = await th.updateItem(app, {
        id: item.id,
        title: text,
        notes: text,
        assignedTo: text,
      });

      expect(updated).toMatchObject({ title: text, notes: text, assignedTo: text });
      expect(await backlog()).toStrictEqual([updated]);
    });

    it.each(HOSTILE_TEXT)('keeps $name unchanged as a category name', async ({ text }) => {
      const res = await send('POST', '/api/categories', { name: text, colour: 'red' });
      const listed = await send('GET', '/api/categories');

      expect(res.statusCode).toBe(201);
      expect(CategorySchema.parse(res.json()).name).toBe(text);
      expect(z.array(CategorySchema).parse(listed.json())).toStrictEqual([res.json()]);
    });

    it.each(HOSTILE_TEXT)('searches for $name as plain text', async ({ text }) => {
      await addItem({ title: 'decoy', notes: 'nothing hostile here' });
      const wanted = await addItem({ title: 'wanted', notes: text });

      const res = await send('GET', `/api/items?text=${encodeURIComponent(text)}`);

      expect(res.statusCode).toBe(200);
      expect(res.json()).toStrictEqual([wanted]);
    });
  });

  describe('where an id belongs', () => {
    const HOSTILE_IDS = ["' OR '1'='1", '1; DROP TABLE work_items', '../../board', '__proto__'];

    it.each(HOSTILE_IDS)('finds no item, category or card to change for %s', async (id) => {
      const item = await addItem({ title: 'keep me' });
      const path = encodeURIComponent(id);

      const replies = [
        await send('PATCH', `/api/items/${path}`, { title: 'taken' }),
        await send('POST', `/api/items/${path}/archive`),
        await send('DELETE', `/api/items/${path}`),
        await send('DELETE', `/api/categories/${path}`),
        await send('POST', '/api/items', { title: 'A', categoryId: id }),
        await send('POST', '/trpc/workItem.delete', { id }),
      ];

      // 400 for the fifth: an item cannot be given a category that is not there.
      expect(replies.map((reply) => reply.statusCode)).toStrictEqual([
        404, 404, 404, 404, 400, 404,
      ]);
      expect(await backlog()).toStrictEqual([item]);
    });
  });

  describe('where a fixed set of values belongs', () => {
    it.each([
      { field: 'state', body: { title: 'A', state: "todo'; --" } },
      { field: 'size', body: { title: 'A', size: '<script>' } },
      { field: 'title', body: { title: { $ne: null } } },
      { field: 'notes', body: { title: 'A', notes: ['a', 'b'] } },
    ])('refuses a hostile $field', async ({ body }) => {
      const res = await send('POST', '/api/items', body);

      expect(res.statusCode).toBe(400);
      expect(await backlog()).toStrictEqual([]);
    });

    it('refuses a category colour that is not one of them', async () => {
      const res = await send('POST', '/api/categories', {
        name: 'A',
        colour: 'red; background:url(//evil.example)',
      });

      expect(res.statusCode).toBe(400);
    });
  });

  describe('in the shape of the request', () => {
    function postRaw(payload: string) {
      return app.inject({
        method: 'POST',
        url: '/api/items',
        cookies: th.SIGNED_IN,
        headers: { 'content-type': 'application/json' },
        payload,
      });
    }

    it.each([
      { name: 'JSON that does not parse', payload: '{"title":', status: 400 },
      {
        name: 'a key that reaches for the prototype',
        payload: '{"title":"A","__proto__":{"admin":true}}',
        status: 400,
      },
      {
        name: 'a body far too large',
        payload: JSON.stringify({ title: 'A', notes: 'a'.repeat(2_000_000) }),
        status: 413,
      },
    ])('refuses $name', async ({ payload, status }) => {
      const res = await postRaw(payload);

      expect(res.statusCode).toBe(status);
      expect(await backlog()).toStrictEqual([]);
    });
  });
});

describe('hostile input at sign-in', () => {
  let services: AppServices;
  let app: FastifyInstance;

  // Once, because hashing a password is slow on purpose. No test here changes what is stored.
  beforeAll(async () => {
    services = await createAppServices(':memory:');
    await services.auth.setPassword(th.TEST_CREDENTIALS);
    app = await buildServer({ logLevel: 'silent', services });
  });

  afterAll(async () => {
    await app.close();
    await services.close();
  });

  // Fewer than it takes to pause sign-in, which would refuse them all for the wrong reason.
  it.each([
    { name: 'SQL as the username', username: "' OR '1'='1", password: 'x' },
    { name: 'SQL as the password', username: 'ada', password: "' OR '1'='1' --" },
    { name: 'a comment after the username', username: "ada'--", password: 'x' },
  ])('signs nobody in with $name', async ({ username, password }) => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username, password },
    });

    expect([400, 401]).toContain(res.statusCode);
    expect(res.cookies).toStrictEqual([]);
  });

  it.each(["' OR '1'='1", '1 UNION SELECT * FROM sessions', '../sessions'])(
    'treats the session cookie %s as signed out',
    async (token) => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/board',
        cookies: { [SESSION_COOKIE]: token },
      });

      expect(res.statusCode).toBe(401);
    },
  );

  it('still signs in the real account after all that', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: th.TEST_CREDENTIALS,
    });

    expect(res.statusCode).toBe(200);
  });
});
