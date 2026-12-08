import {
  TITLE_MAX_LENGTH,
  WorkItemNumberSchema,
  WorkItemStateSchema,
  type WorkItem,
} from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as th from './test-fixtures';

describe('workItem router - create', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    ({ app } = await th.makeTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  interface CreateCase {
    name: string;
    // `position` is not an input: one case sends it to show that the server ignores it.
    sent: Partial<Pick<WorkItem, 'title' | 'notes' | 'state' | 'position'>>;
    stored: Partial<WorkItem>;
  }

  it.each<CreateCase>([
    {
      name: 'fills in the defaults for a title only',
      sent: { title: 'Write the tests' },
      stored: {
        title: 'Write the tests',
        notes: '',
        state: 'backlog',
        position: 0,
        boardNumber: WorkItemNumberSchema.parse(1),
        archivedAt: null,
      },
    },
    {
      name: 'ignores a position sent by the client',
      sent: { title: 'Write the tests', state: 'todo', position: 5 },
      stored: { position: 0 },
    },
    {
      name: 'trims whitespace around the title',
      sent: { title: '   Write the tests   ' },
      stored: { title: 'Write the tests' },
    },
  ])('$name', async ({ sent, stored }) => {
    const item = await th.createItem(app, sent);
    expect(item).toMatchObject(stored);
  });

  it.each(WorkItemStateSchema.options)('creates an item in the %s state', async (state) => {
    const item = await th.createItem(app, { title: 'Write the tests', state });
    expect(item.state).toBe(state);
  });

  it('numbers items across the board but positions them per column', async () => {
    const first = await th.createItem(app, { title: 'A', state: 'todo' });
    const second = await th.createItem(app, { title: 'B', state: 'todo' });
    const third = await th.createItem(app, { title: 'C', state: 'done' });

    expect([first, second, third].map((i) => [i.boardNumber, i.position])).toStrictEqual([
      [1, 0],
      [2, 1],
      [3, 0],
    ]);
  });

  it('gives two creates in one batch their own positions', async () => {
    // The web app's `httpBatchLink` sends calls made at the same moment as one request like this, and the
    // server runs them at the same time.
    const res = await app.inject({
      method: 'POST',
      cookies: th.SIGNED_IN,
      url: '/trpc/workItem.create,workItem.create?batch=1',
      payload: { 0: { title: 'A', state: 'todo' }, 1: { title: 'B', state: 'todo' } },
    });
    const board = await th.getBoard(app);

    expect(res.statusCode).toBe(200);
    expect(board.todo.map((i) => [i.title, i.boardNumber, i.position])).toStrictEqual([
      ['A', 1, 0],
      ['B', 2, 1],
    ]);
  });

  it('shows a created item in its column on the board', async () => {
    const created = await th.createItem(app, { title: 'Write the tests', state: 'todo' });

    const board = await th.getBoard(app);

    expect(board.todo).toStrictEqual([created]);
    expect(board.backlog).toStrictEqual([]);
  });

  // failure cases

  interface RejectedCase {
    name: string;
    sent: CreateCase['sent'];
    code: string;
    field: string;
  }

  const rejectedCases: RejectedCase[] = [
    {
      name: 'whitespace only title',
      sent: { title: '   ' },
      code: 'too_small',
      field: 'title',
    },
    {
      name: 'too long title',
      sent: { title: 'a'.repeat(TITLE_MAX_LENGTH + 1) },
      code: 'too_big',
      field: 'title',
    },
  ];

  it.each(rejectedCases)('$name is rejected', async ({ sent, code, field }) => {
    const res = await app.inject({
      method: 'POST',
      cookies: th.SIGNED_IN,
      url: '/trpc/workItem.create',
      payload: sent,
    });

    expect(res.statusCode).toBe(400);
    expect(th.validationIssues(res)).toStrictEqual([{ code, path: [field] }]);
    await th.expectEmptyBoard(app);
  });
});
