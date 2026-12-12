import { WorkItemSchema } from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as th from './test-fixtures';

describe('the size of a work item, through the API', () => {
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
    const created = await th.createItem(app, { title: 'A', size: 'large' });

    const updated = await th.updateItem(app, { id: created.id, size: null });

    expect(created.size).toBe('large');
    expect(updated.size).toBeNull();
  });

  it('is empty when an item is created without one', async () => {
    const created = await th.createItem(app, { title: 'A' });

    expect(created.size).toBeNull();
  });

  it('is set and read over REST', async () => {
    const created = await send('POST', '/api/items', { title: 'A' });
    const { id } = WorkItemSchema.parse(created.json());

    const updated = await send('PATCH', `/api/items/${id}`, { size: 'small' });
    const board = await send('GET', '/api/board');

    expect(updated.statusCode).toBe(200);
    expect(board.json()).toMatchObject({ backlog: [{ id, size: 'small' }] });
  });

  it('is kept when only something else is changed over REST', async () => {
    const created = await send('POST', '/api/items', { title: 'A', size: 'medium' });
    const { id } = WorkItemSchema.parse(created.json());

    const updated = await send('PATCH', `/api/items/${id}`, { title: 'B' });

    expect(updated.json()).toMatchObject({ title: 'B', size: 'medium' });
  });

  it('answers a size that does not exist with 400 when it is changed', async () => {
    const created = await send('POST', '/api/items', { title: 'A' });
    const { id } = WorkItemSchema.parse(created.json());

    const res = await send('PATCH', `/api/items/${id}`, { size: 'huge' });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({
      message: 'Invalid request',
      issues: [{ path: 'size', message: expect.any(String) as string }],
    });
  });
});
