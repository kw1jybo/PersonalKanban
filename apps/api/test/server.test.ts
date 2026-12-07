import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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

  // The router tests supply their own service; this one goes through the real wiring.
  it('serves work items with the real service', async () => {
    const item = await th.createItem(app, { title: 'Smoke test' });

    expect(item.boardNumber).toBe(1);
  });
});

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
    const before = await buildServer(options);
    const first = await th.createItem(before, { title: 'Before the restart' });
    await before.close();

    const after = await buildServer(options);
    const board = await th.getBoard(after);
    const second = await th.createItem(after, { title: 'After the restart' });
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
});
