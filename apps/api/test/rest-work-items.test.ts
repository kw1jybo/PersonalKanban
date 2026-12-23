import { BoardSchema, WorkItemSchema, type WorkItem } from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import * as th from './test-fixtures';

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

describe('REST work items', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    ({ app } = await th.makeTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  function send(method: Method, url: string, payload?: object) {
    const request = { method, url, cookies: th.SIGNED_IN };
    return app.inject(payload === undefined ? request : { ...request, payload });
  }

  async function create(title: string): Promise<WorkItem> {
    const res = await send('POST', '/api/items', { title });
    return WorkItemSchema.parse(res.json());
  }

  async function board() {
    const res = await send('GET', '/api/board');
    return BoardSchema.parse(res.json());
  }

  async function archive() {
    const res = await send('GET', '/api/archive');
    return z.array(WorkItemSchema).parse(res.json());
  }

  describe('POST /api/items', () => {
    it('creates an item, filling in the defaults', async () => {
      const res = await send('POST', '/api/items', { title: '  Write the docs ' });

      expect(res.statusCode).toBe(201);
      expect(res.json()).toStrictEqual({
        id: expect.any(String) as string,
        boardNumber: 1,
        title: 'Write the docs',
        notes: '',
        state: 'backlog',
        categoryId: null,
        size: null,
        assignedTo: null,
        position: 0,
        createdAt: th.FIXED_CLOCK_DATE_STRING,
        updatedAt: th.FIXED_CLOCK_DATE_STRING,
        archivedAt: null,
      });
    });

    it('shares one board with tRPC', async () => {
      const fromRest = await create('From REST');
      const fromTrpc = await th.createItem(app, { title: 'From tRPC' });

      const rest = await board();
      const trpc = await th.getBoard(app);

      expect(rest.backlog).toStrictEqual([fromRest, fromTrpc]);
      expect(trpc).toStrictEqual(rest);
    });

    it.each([
      { name: 'no title', payload: {}, path: 'title' },
      { name: 'a blank title', payload: { title: '   ' }, path: 'title' },
      { name: 'an unknown column', payload: { title: 'A', state: 'someday' }, path: 'state' },
      { name: 'an unknown size', payload: { title: 'A', size: 'huge' }, path: 'size' },
      { name: 'a blank assignee', payload: { title: 'A', assignedTo: '  ' }, path: 'assignedTo' },
    ])('refuses $name with 400 and stores nothing', async ({ payload, path }) => {
      const res = await send('POST', '/api/items', payload);

      expect(res.statusCode).toBe(400);
      expect(res.json()).toStrictEqual({
        message: 'Invalid request',
        issues: [{ path, message: expect.any(String) as string }],
      });
      await th.expectEmptyBoard(app);
    });
  });

  describe('PATCH /api/items/:id', () => {
    it('changes only what is sent', async () => {
      const item = await create('Before');

      const res = await send('PATCH', `/api/items/${item.id}`, { notes: 'Some notes' });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toStrictEqual({ ...item, notes: 'Some notes' });
    });

    it('goes by the id in the address, not one in the body', async () => {
      const first = await create('First');
      const second = await create('Second');

      await send('PATCH', `/api/items/${first.id}`, { id: second.id, title: 'Renamed' });
      const result = await board();

      expect(result.backlog.map((item) => item.title)).toEqual(['Renamed', 'Second']);
    });
  });

  describe('POST /api/items/:id/move', () => {
    it('moves the item', async () => {
      const item = await create('Move me');

      const res = await send('POST', `/api/items/${item.id}/move`, { state: 'done', position: 0 });
      const result = await board();

      expect(res.statusCode).toBe(200);
      expect(result.done).toStrictEqual([{ ...item, state: 'done' }]);
      expect(result.backlog).toEqual([]);
    });

    it('refuses a negative position with 400', async () => {
      const item = await create('Stay');

      const res = await send('POST', `/api/items/${item.id}/move`, {
        state: 'done',
        position: -1,
      });

      expect(res.statusCode).toBe(400);
    });
  });

  it('archives, restores and, once archived again, deletes an item', async () => {
    const item = await create('Round trip');
    const url = `/api/items/${item.id}`;

    const archived = await send('POST', `${url}/archive`);
    const whileArchived = await archive();
    const restored = await send('POST', `${url}/restore`);
    await send('POST', `${url}/archive`);
    const deleted = await send('DELETE', url);

    expect([archived.statusCode, restored.statusCode, deleted.statusCode]).toEqual([200, 200, 204]);
    expect(whileArchived.map((entry) => entry.id)).toEqual([item.id]);
    expect(restored.json()).toStrictEqual(item);
    expect(deleted.body).toBe('');
    expect(await archive()).toEqual([]);
    await th.expectEmptyBoard(app);
  });

  describe('an item named like PK-1', () => {
    it('can be used in place of the id, in either case, by every item route', async () => {
      await create('Named');

      const replies = [
        await send('PATCH', '/api/items/PK-1', { title: 'Renamed' }),
        await send('POST', '/api/items/pk-1/move', { state: 'done', position: 0 }),
        await send('POST', '/api/items/PK-1/archive'),
        await send('POST', '/api/items/PK-1/restore'),
        await send('POST', '/api/items/PK-1/archive'),
        await send('DELETE', '/api/items/PK-1'),
      ];

      expect(replies.map((reply) => reply.statusCode)).toEqual([200, 200, 200, 200, 200, 204]);
      expect(await archive()).toEqual([]);
      await th.expectEmptyBoard(app);
    });

    it('picks the item with that number', async () => {
      await create('First');
      await create('Second');

      await send('PATCH', '/api/items/PK-2', { title: 'Renamed' });
      const result = await board();

      expect(result.backlog.map((item) => item.title)).toEqual(['First', 'Renamed']);
    });

    it('answers 404 for a number no item has', async () => {
      const res = await send('POST', '/api/items/PK-9/archive');

      expect(res.statusCode).toBe(404);
      expect(res.json()).toStrictEqual({ message: 'Work item PK-9 not found' });
    });
  });

  it.each([
    { method: 'PATCH', path: '', payload: { title: 'x' } },
    { method: 'POST', path: '/move', payload: { state: 'done', position: 0 } },
    { method: 'POST', path: '/archive', payload: undefined },
    { method: 'POST', path: '/restore', payload: undefined },
    { method: 'DELETE', path: '', payload: undefined },
  ] as const)('answers 404 to $method of an unknown item$path', async (request) => {
    const res = await send(request.method, `/api/items/nope${request.path}`, request.payload);

    expect(res.statusCode).toBe(404);
    expect(res.json()).toStrictEqual({ message: 'Work item nope not found' });
  });

  it.each([
    { name: 'editing', archived: true, method: 'PATCH', path: '', payload: { title: 'x' } },
    {
      name: 'moving',
      archived: true,
      method: 'POST',
      path: '/move',
      payload: { state: 'done', position: 0 },
    },
    { name: 'deleting', archived: false, method: 'DELETE', path: '', payload: undefined },
  ] as const)('answers 409 to $name an item in the wrong state', async (request) => {
    const item = await create('Contested');
    if (request.archived) {
      await send('POST', `/api/items/${item.id}/archive`);
    }

    const res = await send(request.method, `/api/items/${item.id}${request.path}`, request.payload);

    expect(res.statusCode).toBe(409);
  });
});
