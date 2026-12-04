import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as th from './test-fixtures';
import type { FastifyInstance } from 'fastify';
import {
  WorkItemStateSchema,
  type Board,
  type MoveWorkItemInput,
  type WorkItem,
  type WorkItemState,
} from '@personalkanban/shared';

describe('workItem router - move', () => {
  let app: FastifyInstance;
  let initialBoard: Board;
  let setNow: (date: Date) => void;

  // Three items in every column except blocked, titled 'Item <state> <n>' with n counting across the board.
  beforeEach(async () => {
    ({ app, setNow } = await th.makeTestApp());
    let j = 0;
    // skip blocked state for a 0 item column.
    for (const state of ['backlog', 'todo', 'in_progress', 'done'] as const) {
      for (let i = 0; i < 3; i++, j++) {
        await th.createItem(app, { title: `Item ${state} ${String(j)}`, notes: '', state });
      }
    }
    initialBoard = await th.getBoard(app);
    setNow(th.FIXED_CLOCK_DATE_ARCHIVED());
  });

  afterEach(async () => {
    await app.close();
  });

  /** The item with this title as it was before the test did anything. */
  function itemTitled(title: string): WorkItem {
    const found = Object.values(initialBoard)
      .flat()
      .find((item) => item.title === title);
    if (found === undefined) {
      throw new Error(`No item titled ${title}`);
    }
    return found;
  }

  interface MoveCase {
    name: string;
    /** Title of the item to move. */
    moving: string;
    to: Pick<MoveWorkItemInput, 'state' | 'position'>;
    /** Only the columns that change, as titles in their new order. */
    columns: Partial<Record<WorkItemState, string[]>>;
  }

  /** `initialBoard` with the changed columns rebuilt and renumbered, and `moved` in its new place. */
  function boardAfterMove(columns: MoveCase['columns'], moved: WorkItem): Board {
    const board = { ...initialBoard };
    for (const state of WorkItemStateSchema.options) {
      const titles = columns[state];
      if (titles !== undefined) {
        board[state] = titles.map((title, position) =>
          title === moved.title ? moved : { ...itemTitled(title), position },
        );
      }
    }
    return board;
  }

  const moveCases: MoveCase[] = [
    {
      name: 'to another column',
      moving: 'Item todo 4',
      to: { state: 'done', position: 1 },
      columns: {
        todo: ['Item todo 3', 'Item todo 5'],
        done: ['Item done 9', 'Item todo 4', 'Item done 10', 'Item done 11'],
      },
    },
    {
      name: 'into an empty column',
      moving: 'Item todo 4',
      to: { state: 'blocked', position: 0 },
      columns: {
        todo: ['Item todo 3', 'Item todo 5'],
        blocked: ['Item todo 4'],
      },
    },
    {
      name: 'down within its column',
      moving: 'Item backlog 0',
      to: { state: 'backlog', position: 2 },
      columns: { backlog: ['Item backlog 1', 'Item backlog 2', 'Item backlog 0'] },
    },
    {
      name: 'up within its column',
      moving: 'Item backlog 2',
      to: { state: 'backlog', position: 0 },
      columns: { backlog: ['Item backlog 2', 'Item backlog 0', 'Item backlog 1'] },
    },
    {
      name: 'past the end, landing last',
      moving: 'Item todo 4',
      to: { state: 'done', position: 99 },
      columns: {
        todo: ['Item todo 3', 'Item todo 5'],
        done: ['Item done 9', 'Item done 10', 'Item done 11', 'Item todo 4'],
      },
    },
  ];

  it.each(moveCases)('moves $name', async ({ moving, to, columns }) => {
    const itemToMove = itemTitled(moving);
    const expectedMoved: WorkItem = {
      ...itemToMove,
      state: to.state,
      position: columns[to.state]?.indexOf(moving) ?? -1,
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    };

    const moved = await th.moveItem(app, { id: itemToMove.id, ...to });
    const boardAfter = await th.getBoard(app);

    expect(moved).toStrictEqual(expectedMoved);
    expect(boardAfter).toStrictEqual(boardAfterMove(columns, expectedMoved));
  });

  it('changes nothing when an item is moved to where it already is', async () => {
    const itemToMove = itemTitled('Item todo 4');

    const moved = await th.moveItem(app, { id: itemToMove.id, state: 'todo', position: 1 });
    const boardAfter = await th.getBoard(app);

    expect(moved).toStrictEqual(itemToMove);
    expect(boardAfter).toStrictEqual(initialBoard);
  });

  // failure cases

  interface RejectedCase {
    name: string;
    /** Replaces part of an otherwise valid request. Loose, to allow what a client shouldn't send. */
    sent: { state?: string; position?: number };
    code: string;
    field: string;
  }

  const rejectedCases: RejectedCase[] = [
    {
      name: 'a negative position',
      sent: { position: -1 },
      code: 'too_small',
      field: 'position',
    },
    {
      name: 'a fractional position',
      sent: { position: 1.5 },
      code: 'invalid_type',
      field: 'position',
    },
    {
      name: 'an unknown state',
      sent: { state: 'someday' },
      code: 'invalid_value',
      field: 'state',
    },
  ];

  it.each(rejectedCases)('rejects $name', async ({ sent, code, field }) => {
    const { id } = itemTitled('Item todo 4');

    const res = await app.inject({
      method: 'POST',
      url: '/trpc/workItem.move',
      payload: { id, state: 'done', position: 0, ...sent },
    });
    const boardAfter = await th.getBoard(app);

    expect(res.statusCode).toBe(400);
    expect(th.validationIssues(res)).toStrictEqual([{ code, path: [field] }]);
    expect(boardAfter).toStrictEqual(initialBoard);
  });

  // Not a row in the table above: "not found" is a domain error, so its message is plain text.
  it('rejects an unknown id with 404', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/trpc/workItem.move',
      payload: { id: 'non-existent-id', state: 'done', position: 0 },
    });
    const boardAfter = await th.getBoard(app);

    expect(res.statusCode).toBe(404);
    // The message too, because a misspelled URL is also a 404.
    expect(res.json()).toMatchObject({ error: { message: 'Work item non-existent-id not found' } });
    expect(boardAfter).toStrictEqual(initialBoard);
  });
});
