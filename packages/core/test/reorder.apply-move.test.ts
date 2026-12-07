import {
  BoardSchema,
  WorkItemIdSchema,
  type Board,
  type WorkItemState,
} from '@personalkanban/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { applyMove } from '../src/reorder';
import * as th from './test-fixtures';

interface WithinColumnCase {
  name: string;
  from: number;
  to: number;
  /** The column afterwards, as the starting indexes of its items, in order. */
  order: number[];
}

const WITHIN_COLUMN_CASES: WithinColumnCase[] = [
  { name: 'down to the end', from: 0, to: 2, order: [1, 2, 0] },
  { name: 'down by one', from: 0, to: 1, order: [1, 0, 2] },
  { name: 'up to the start', from: 2, to: 0, order: [2, 0, 1] },
  { name: 'up by one', from: 2, to: 1, order: [0, 2, 1] },
];

interface IntoColumnCase {
  name: string;
  /** The index in the target column that the item is dropped at. */
  to: number;
}

const INTO_COLUMN_CASES: IntoColumnCase[] = [
  { name: 'at the start', to: 0 },
  { name: 'in the middle', to: 1 },
  { name: 'at the end', to: 3 },
];

interface OwnPlaceCase {
  state: WorkItemState;
  index: number;
}

const OWN_PLACE_CASES: OwnPlaceCase[] = [
  { state: 'backlog', index: 0 },
  { state: 'todo', index: 1 },
  { state: 'done', index: 2 },
];

describe('applyMove', () => {
  let board: Board;

  // A fresh board for each test: three items in each column except `blocked`, which is empty.
  beforeEach(async () => {
    const { service } = th.makeTestService();
    await th.fillBoardWithItems(service);
    board = await service.getBoard();
  });

  it.each(WITHIN_COLUMN_CASES)('moves an item within its column: $name', ({ from, to, order }) => {
    const moving = th.itemAt(board.backlog, from);

    const after = applyMove(board, { id: moving.id, state: 'backlog', position: to });

    // Every item keeps its fields; only the positions change, to match the new order.
    const expected = order.map((original, position) => ({
      ...th.itemAt(board.backlog, original),
      position,
    }));
    expect(after.backlog).toStrictEqual(expected);
  });

  it.each(INTO_COLUMN_CASES)('moves an item to another column: $name', ({ to }) => {
    const moving = th.itemAt(board.backlog, 1);

    const after = applyMove(board, { id: moving.id, state: 'todo', position: to });

    // The source closes the gap. The target makes room, and the item takes its new `state`.
    const expectedBacklog = [th.itemAt(board.backlog, 0), th.itemAt(board.backlog, 2)].map(
      (item, position) => ({ ...item, position }),
    );
    const expectedTodo = board.todo
      .toSpliced(to, 0, { ...moving, state: 'todo' })
      .map((item, position) => ({ ...item, position }));
    expect(after.backlog).toStrictEqual(expectedBacklog);
    expect(after.todo).toStrictEqual(expectedTodo);
  });

  it('moves an item into an empty column', () => {
    const moving = th.itemAt(board.backlog, 1);

    const after = applyMove(board, { id: moving.id, state: 'blocked', position: 0 });

    expect(after.blocked).toStrictEqual([{ ...moving, state: 'blocked', position: 0 }]);
    expect(after.backlog.map((item) => item.position)).toStrictEqual([0, 1]);
  });

  it.each([
    { name: 'its own column', state: 'backlog' },
    { name: 'another column', state: 'todo' },
    { name: 'an empty column', state: 'blocked' },
  ] as const)('puts the item last when the position is past the end: $name', ({ state }) => {
    const moving = th.itemAt(board.backlog, 0);

    const after = applyMove(board, { id: moving.id, state, position: 99 });

    const others = board[state]
      .filter((item) => item.id !== moving.id)
      .map((item, position) => ({ ...item, position }));
    const expected = [...others, { ...moving, state, position: others.length }];
    expect(after[state]).toStrictEqual(expected);
  });

  it.each(OWN_PLACE_CASES)(
    'gives an equal board when the item is moved to its own place: $state $index',
    ({ state, index }) => {
      const moving = th.itemAt(board[state], index);

      const after = applyMove(board, { id: moving.id, state, position: index });

      expect(after).toStrictEqual(board);
    },
  );

  it('gives an equal board for an id that is not on the board', () => {
    const missingId = WorkItemIdSchema.parse('no-such-item');

    const after = applyMove(board, { id: missingId, state: 'todo', position: 0 });

    expect(after).toStrictEqual(board);
  });

  it('leaves the other columns as they were', () => {
    const moving = th.itemAt(board.backlog, 1);

    const after = applyMove(board, { id: moving.id, state: 'todo', position: 1 });

    expect(th.withoutColumns(after, ['backlog', 'todo'])).toStrictEqual(
      th.withoutColumns(board, ['backlog', 'todo']),
    );
  });

  it('does not change the board it is given', () => {
    // A deep copy to compare with afterwards: zod builds new objects as it parses.
    const before = BoardSchema.parse(board);
    const moving = th.itemAt(board.backlog, 1);

    applyMove(board, { id: moving.id, state: 'todo', position: 1 });

    expect(board).toStrictEqual(before);
  });
});
