import { WorkItemSchema, type Category } from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import * as th from './test-fixtures';

describe('REST API - search', () => {
  let app: FastifyInstance;
  let home: Category;

  beforeEach(async () => {
    const made = await th.makeTestApp();
    app = made.app;
    home = await made.categories.createCategory({ name: 'Home', colour: 'blue' });
    await th.createItem(app, { title: 'Paint the fence', categoryId: home.id });
    await th.createItem(app, { title: 'Paint the shed' });
    await th.createItem(app, { title: 'Call the bank' });
    const old = await th.createItem(app, { title: 'Paint the gate' });
    await th.archiveItem(app, { id: old.id });
  });

  afterEach(async () => {
    await app.close();
  });

  function get(url: string) {
    return app.inject({ method: 'GET', url, cookies: th.SIGNED_IN });
  }

  async function titles(url: string): Promise<string[]> {
    const res = await get(url);
    expect(res.statusCode).toBe(200);
    return z
      .array(WorkItemSchema)
      .parse(res.json())
      .map((item) => item.title);
  }

  it.each([
    {
      name: 'everything on the board with nothing asked',
      query: '',
      found: ['Paint the fence', 'Paint the shed', 'Call the bank'],
    },
    { name: 'text', query: '?text=PAINT', found: ['Paint the fence', 'Paint the shed'] },
    { name: 'an item name', query: '?text=pk-3', found: ['Call the bank'] },
    {
      name: 'the archive when asked',
      query: '?text=paint&includeArchived=true',
      found: ['Paint the fence', 'Paint the shed', 'Paint the gate'],
    },
    {
      name: 'not the archive when told not to',
      query: '?text=gate&includeArchived=false',
      found: [],
    },
  ])('finds $name', async ({ query, found }) => {
    const result = await titles(`/api/items${query}`);

    expect(result).toStrictEqual(found);
  });

  it('finds the items of one category', async () => {
    const result = await titles(`/api/items?categoryId=${home.id}`);

    expect(result).toStrictEqual(['Paint the fence']);
  });

  it.each([
    {
      name: 'a flag that is not yes or no',
      query: 'includeArchived=maybe',
      path: 'includeArchived',
    },
    { name: 'an empty category', query: 'categoryId=', path: 'categoryId' },
  ])('refuses $name with 400', async ({ query, path }) => {
    const res = await get(`/api/items?${query}`);

    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ issues: [{ path }] });
  });
});
