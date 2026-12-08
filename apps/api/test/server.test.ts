import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createAppServices } from '../src/composition';
import { buildServer } from '../src/server';
import * as th from './test-fixtures';

describe('HTTP server', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildServer({ logLevel: 'silent' });
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports health', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('serves hello.greet over tRPC, with the default greeting', async () => {
    const input = encodeURIComponent(JSON.stringify({ name: 'Ada' }));
    const res = await app.inject({ method: 'GET', url: `/trpc/hello.greet?input=${input}` });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ result: { data: { message: string; authenticated: boolean } } }>();
    expect(body.result.data.message).toBe('Hola, Ada!');
    expect(body.result.data.authenticated).toBe(false);
  });

  it('uses the greeting the caller sends', async () => {
    const input = encodeURIComponent(JSON.stringify({ name: 'Ada', greeting: 'Howdy' }));
    const res = await app.inject({ method: 'GET', url: `/trpc/hello.greet?input=${input}` });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ result: { data: { message: string } } }>();
    expect(body.result.data.message).toBe('Howdy, Ada!');
  });

  it('rejects invalid input with 400', async () => {
    const input = encodeURIComponent(JSON.stringify({ name: '   ' }));
    const res = await app.inject({ method: 'GET', url: `/trpc/hello.greet?input=${input}` });
    expect(res.statusCode).toBe(400);
  });

  it('keeps the board closed to a request that is not signed in', async () => {
    const res = await app.inject({ method: 'GET', url: '/trpc/workItem.board' });

    expect(res.statusCode).toBe(401);
  });
});

/** What `pnpm set-password` does to a database. */
async function makeAccount(databaseFile: string): Promise<void> {
  const services = await createAppServices(databaseFile);
  await services.auth.setPassword(th.TEST_CREDENTIALS);
  await services.close();
}

describe('HTTP server on a database file', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'personalkanban-'));
  });

  // On Windows this fails if a server left the database file open.
  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it('still has the board after a restart', async () => {
    const options = { logLevel: 'silent', databaseFile: join(directory, 'kanban.db') };
    await makeAccount(options.databaseFile);
    const before = await buildServer(options);
    const cookies = th.cookiesFrom(await th.login(before));
    const first = await th.createItem(before, { title: 'Before the restart' }, cookies);
    await before.close();

    const after = await buildServer(options);
    const board = await th.getBoard(after, cookies);
    const second = await th.createItem(after, { title: 'After the restart' }, cookies);
    await after.close();

    expect(board).toStrictEqual({
      backlog: [first],
      todo: [],
      in_progress: [],
      blocked: [],
      done: [],
    });
    // The counter and the column carry on from where they were.
    expect([second.boardNumber, second.position]).toStrictEqual([2, 1]);
  });

  // The real hasher, tokens, cookie and tables together.
  it('signs in with the account in the database, and stays signed in after a restart', async () => {
    const options = { logLevel: 'silent', databaseFile: join(directory, 'kanban.db') };
    await makeAccount(options.databaseFile);

    const before = await buildServer(options);
    const res = await th.login(before);
    const cookies = th.cookiesFrom(res);
    await before.close();

    const after = await buildServer(options);
    const user = await th.whoAmI(after, cookies);
    await after.close();

    expect(res.statusCode).toBe(200);
    expect(user).toEqual(th.resultData(res));
  });
});
