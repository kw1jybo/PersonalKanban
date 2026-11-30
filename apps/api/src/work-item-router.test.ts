import {
  BoardSchema,
  WorkItemSchema,
  WorkItemStateSchema,
  type WorkItem,
} from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildServer } from './server';

async function expectEmptyBoard(app: FastifyInstance): Promise<void> {
  const res = await app.inject({ method: 'GET', url: '/trpc/workItem.board' });

  expect(res.statusCode).toBe(200);
  expect(res.json<{ result: { data: unknown } }>().result.data).toStrictEqual({
    backlog: [],
    todo: [],
    in_progress: [],
    blocked: [],
    done: [],
  });
}

async function createItem(app: FastifyInstance, payload: object): Promise<WorkItem> {
  const res = await app.inject({ method: 'POST', url: '/trpc/workItem.create', payload });
  expect(res.statusCode).toBe(200);
  return WorkItemSchema.parse(res.json<{ result: { data: unknown } }>().result.data);
}

describe('workItem router', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    app = await buildServer({ logLevel: 'silent' });
  });

  afterEach(async () => {
    await app.close();
  });

  describe('board', () => {
    it('returns every state with no items on a new server', async () => {
      await expectEmptyBoard(app);
    });
  });

  describe('create', () => {
    it('fills in the defaults when only a title is sent', async () => {
      const item = await createItem(app, { title: 'Write the tests' });

      expect(item).toMatchObject({
        title: 'Write the tests',
        notes: '',
        state: 'backlog',
        position: 0,
        boardNumber: 1,
        archivedAt: null,
      });
    });

    it.each(WorkItemStateSchema.options)('creates an item in the %s state', async (state) => {
      const item = await createItem(app, { title: 'Write the tests', state });
      expect(item.state).toBe(state);
    });

    it('numbers items across the board but positions them per column', async () => {
      const first = await createItem(app, { title: 'A', state: 'todo' });
      const second = await createItem(app, { title: 'B', state: 'todo' });
      const third = await createItem(app, { title: 'C', state: 'done' });

      expect([first, second, third].map((i) => [i.boardNumber, i.position])).toStrictEqual([
        [1, 0],
        [2, 1],
        [3, 0],
      ]);
    });

    it('ignores a position sent by the client', async () => {
      const item = await createItem(app, { title: 'Write the tests', state: 'todo', position: 5 });
      expect(item.position).toBe(0);
    });

    it('shows a created item in its column on the board', async () => {
      const created = await createItem(app, { title: 'Write the tests', state: 'todo' });

      const res = await app.inject({ method: 'GET', url: '/trpc/workItem.board' });
      const board = BoardSchema.parse(res.json<{ result: { data: unknown } }>().result.data);

      expect(board.todo).toStrictEqual([created]);
      expect(board.backlog).toStrictEqual([]);
    });

    it('trims whitespace in front and at end of title', async () => {
      const item = await createItem(app, { title: '   Write the tests   ' });
      expect(item).toMatchObject({
        title: 'Write the tests',
      });
    });

    it('whitespace only title is rejected', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/trpc/workItem.create',
        payload: { title: '   ' },
      });

      expect(res.statusCode).toBe(400);
      await expectEmptyBoard(app);
    });
  });
});
