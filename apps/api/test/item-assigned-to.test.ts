import { WorkItemSchema } from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as th from './test-fixtures';

describe('who a work item is assigned to, through the API', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    ({ app } = await th.makeTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  function send(method: 'GET' | 'POST' | 'PATCH', url: string, payload?: object) {
    const request = { method, url, cookies: th.SIGNED_IN };
    return app.inject(payload === undefined ? request : { ...request, payload });
  }

  it('is set and taken away over tRPC', async () => {
    const created = await th.createItem(app, { title: 'A', assignedTo: 'Sam' });

    const updated = await th.updateItem(app, { id: created.id, assignedTo: null });

    expect(created.assignedTo).toBe('Sam');
    expect(updated.assignedTo).toBeNull();
  });

  it('is empty when an item is created without one', async () => {
    const created = await th.createItem(app, { title: 'A' });

    expect(created.assignedTo).toBeNull();
  });

  it('is trimmed', async () => {
    const created = await th.createItem(app, { title: 'A', assignedTo: '  Sam Rivera ' });

    expect(created.assignedTo).toBe('Sam Rivera');
  });

  it('is set and read over REST', async () => {
    const created = await send('POST', '/api/items', { title: 'A' });
    const { id } = WorkItemSchema.parse(created.json());

    const updated = await send('PATCH', `/api/items/${id}`, { assignedTo: 'Sam' });
    const board = await send('GET', '/api/board');

    expect(updated.statusCode).toBe(200);
    expect(board.json()).toMatchObject({ backlog: [{ id, assignedTo: 'Sam' }] });
  });

  it('is kept when only something else is changed over REST', async () => {
    const created = await send('POST', '/api/items', { title: 'A', assignedTo: 'Sam' });
    const { id } = WorkItemSchema.parse(created.json());

    const updated = await send('PATCH', `/api/items/${id}`, { title: 'B' });

    expect(updated.json()).toMatchObject({ title: 'B', assignedTo: 'Sam' });
  });

  it('is found by a search over REST', async () => {
    await send('POST', '/api/items', { title: 'Paint', assignedTo: 'Sam Rivera' });
    await send('POST', '/api/items', { title: 'Mow', assignedTo: 'Alex' });

    const res = await send('GET', '/api/items?text=rivera');

    const titles = res.json<{ title: string }[]>().map((item) => item.title);
    expect(titles).toStrictEqual(['Paint']);
  });

  it.each([
    { name: 'a blank name', assignedTo: '   ' },
    { name: 'a name that is too long', assignedTo: 'a'.repeat(51) },
  ])('answers $name with 400 when it is changed', async ({ assignedTo }) => {
    const created = await send('POST', '/api/items', { title: 'A' });
    const { id } = WorkItemSchema.parse(created.json());

    const res = await send('PATCH', `/api/items/${id}`, { assignedTo });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({
      message: 'Invalid request',
      issues: [{ path: 'assignedTo', message: expect.any(String) as string }],
    });
  });
});
