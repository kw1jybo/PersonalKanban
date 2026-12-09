import { CategorySchema, type Category } from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as th from './test-fixtures';

describe('REST API - categories', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    ({ app } = await th.makeTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  function send(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: object) {
    const request = { method, url, cookies: th.SIGNED_IN };
    return app.inject(payload === undefined ? request : { ...request, payload });
  }

  async function create(name: string): Promise<Category> {
    const res = await send('POST', '/api/categories', { name, colour: 'blue' });
    expect(res.statusCode).toBe(201);
    return CategorySchema.parse(res.json());
  }

  it('creates a category and lists it', async () => {
    const created = await create('Home');

    const res = await send('GET', '/api/categories');

    expect(res.statusCode).toBe(200);
    expect(res.json()).toStrictEqual([created]);
  });

  it('changes a category', async () => {
    const created = await create('Home');

    const res = await send('PATCH', `/api/categories/${created.id}`, { name: 'House' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toStrictEqual({ ...created, name: 'House' });
  });

  it('deletes a category', async () => {
    const created = await create('Home');

    const res = await send('DELETE', `/api/categories/${created.id}`);
    const listed = await send('GET', '/api/categories');

    expect(res.statusCode).toBe(204);
    expect(listed.json()).toStrictEqual([]);
  });

  it('answers a repeated name with 409 and says why', async () => {
    await create('Home');

    const res = await send('POST', '/api/categories', { name: 'HOME', colour: 'red' });

    expect(res.statusCode).toBe(409);
    expect(res.json()).toStrictEqual({ message: 'There is already a category called HOME' });
  });

  it('answers a bad colour with 400, naming the field', async () => {
    const res = await send('POST', '/api/categories', { name: 'Home', colour: 'mud' });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ issues: [{ path: 'colour' }] });
  });

  it('answers an unknown category with 404', async () => {
    const res = await send('DELETE', '/api/categories/unknown');

    expect(res.statusCode).toBe(404);
  });
});
