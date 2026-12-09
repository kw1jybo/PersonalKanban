import { WorkItemSchema, type Category } from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as th from './test-fixtures';

describe('the category of a work item, through the API', () => {
  let app: FastifyInstance;
  let home: Category;

  beforeEach(async () => {
    const made = await th.makeTestApp();
    app = made.app;
    home = await made.categories.createCategory({ name: 'Home', colour: 'blue' });
  });

  afterEach(async () => {
    await app.close();
  });

  function send(method: 'GET' | 'POST' | 'PATCH', url: string, payload?: object) {
    const request = { method, url, cookies: th.SIGNED_IN };
    return app.inject(payload === undefined ? request : { ...request, payload });
  }

  it('is set and taken away over tRPC', async () => {
    const created = await th.createItem(app, { title: 'A', categoryId: home.id });

    const updated = await th.updateItem(app, { id: created.id, categoryId: null });

    expect(created.categoryId).toBe(home.id);
    expect(updated.categoryId).toBeNull();
  });

  it('is set and read over REST', async () => {
    const created = await send('POST', '/api/items', { title: 'A' });
    const { id } = WorkItemSchema.parse(created.json());

    const updated = await send('PATCH', `/api/items/${id}`, { categoryId: home.id });
    const board = await send('GET', '/api/board');

    expect(updated.statusCode).toBe(200);
    expect(board.json()).toMatchObject({ backlog: [{ id, categoryId: home.id }] });
  });

  it('answers a category that does not exist with 400', async () => {
    const res = await send('POST', '/api/items', { title: 'A', categoryId: 'unknown' });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toStrictEqual({ message: 'Category unknown does not exist' });
  });
});
