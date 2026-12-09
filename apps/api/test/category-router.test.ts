import { CategorySchema, type Category } from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import * as th from './test-fixtures';

describe('category router', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    ({ app } = await th.makeTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  function mutate(name: 'create' | 'update' | 'delete', payload: object) {
    const url = `/trpc/category.${name}`;
    return app.inject({ method: 'POST', url, payload, cookies: th.SIGNED_IN });
  }

  async function create(name: string): Promise<Category> {
    const res = await mutate('create', { name, colour: 'blue' });
    expect(res.statusCode).toBe(200);
    return CategorySchema.parse(th.resultData(res));
  }

  async function list(): Promise<Category[]> {
    const url = '/trpc/category.list';
    const res = await app.inject({ method: 'GET', url, cookies: th.SIGNED_IN });
    expect(res.statusCode).toBe(200);
    return z.array(CategorySchema).parse(th.resultData(res));
  }

  it('creates, changes and deletes a category', async () => {
    const created = await create('Home');

    const updated = await mutate('update', { id: created.id, colour: 'red' });
    const afterUpdate = await list();
    const deleted = await mutate('delete', { id: created.id });
    const afterDelete = await list();

    expect(updated.statusCode).toBe(200);
    expect(afterUpdate).toStrictEqual([{ ...created, colour: 'red' }]);
    expect(deleted.statusCode).toBe(200);
    expect(afterDelete).toStrictEqual([]);
  });

  it('answers a repeated name with 409', async () => {
    await create('Home');

    const res = await mutate('create', { name: 'home', colour: 'red' });

    expect(res.statusCode).toBe(409);
  });

  it.each([
    { name: 'a blank name', sent: { name: ' ', colour: 'blue' }, code: 'too_small' },
    { name: 'an unknown colour', sent: { name: 'Home', colour: 'mud' }, code: 'invalid_value' },
  ])('refuses $name with 400', async ({ sent, code }) => {
    const res = await mutate('create', sent);

    expect(res.statusCode).toBe(400);
    expect(th.validationIssues(res).map((issue) => issue.code)).toStrictEqual([code]);
  });

  it('answers an unknown category with 404', async () => {
    const res = await mutate('delete', { id: 'unknown' });

    expect(res.statusCode).toBe(404);
  });
});
