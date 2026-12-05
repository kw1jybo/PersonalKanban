import { beforeEach, describe, expect, it } from 'vitest';
import type { WorkItemService } from '../src/work-item-service';
import * as th from './test-fixtures';
import {
  WorkItemIdSchema,
  type Board,
  type WorkItem,
  type WorkItemState,
} from '@personalkanban/shared';
import { ConflictError, NotFoundError } from '../src/errors';
import type { WorkItemRepository } from '../src/work-item-repository';

interface ArchivedCase {
  name: string;
  state: WorkItemState;
}

describe('WorkItemService - move', () => {
  let repository: WorkItemRepository;
  let service: WorkItemService;
  let setNow: (date: Date) => void;
  let initialBoard: Board;

  beforeEach(async () => {
    ({ repository, service, setNow } = th.makeTestService());
    await th.fillBoardWithItems(service);
    setNow(th.FIXED_CLOCK_DATE_ARCHIVED());
    initialBoard = await service.getBoard();
  });

  it('moves item to same position in same column', async () => {
    const itemToMove = th.itemAt(initialBoard.todo, 1);
    const moved = await service.moveWorkItem({ id: itemToMove.id, state: 'todo', position: 1 });
    const boardAfter = await service.getBoard();

    expect(moved).toStrictEqual(itemToMove);
    expect(boardAfter).toStrictEqual(initialBoard);
  });

  it('moves a middle item to an empty column', async () => {
    const itemToMove = th.itemAt(initialBoard.todo, 1);
    const expectedMoved: WorkItem = {
      ...itemToMove,
      state: 'blocked',
      position: 0,
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    };

    const moved = await service.moveWorkItem({ id: itemToMove.id, state: 'blocked', position: 0 });
    const boardAfter = await service.getBoard();

    expect(moved).toStrictEqual(expectedMoved);
    expect(boardAfter).toStrictEqual({
      ...initialBoard,
      blocked: [expectedMoved],
      todo: [th.itemAt(initialBoard.todo, 0), { ...th.itemAt(initialBoard.todo, 2), position: 1 }],
    });
  });

  it('moves a middle item to the end of a column', async () => {
    const itemToMove = th.itemAt(initialBoard.backlog, 1);
    const expectedMoved: WorkItem = {
      ...itemToMove,
      state: 'backlog',
      position: 2,
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    };

    const moved = await service.moveWorkItem({ id: itemToMove.id, state: 'backlog', position: 2 });
    const boardAfter = await service.getBoard();

    expect(moved).toStrictEqual(expectedMoved);
    expect(boardAfter).toStrictEqual({
      ...initialBoard,
      backlog: [
        th.itemAt(initialBoard.backlog, 0),
        { ...th.itemAt(initialBoard.backlog, 2), position: 1 },
        expectedMoved,
      ],
    });
  });

  it('moves a middle item to the start of a column', async () => {
    const itemToMove = th.itemAt(initialBoard.backlog, 1);
    const expectedMoved: WorkItem = {
      ...itemToMove,
      state: 'backlog',
      position: 0,
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    };

    const moved = await service.moveWorkItem({ id: itemToMove.id, state: 'backlog', position: 0 });
    const boardAfter = await service.getBoard();

    expect(moved).toStrictEqual(expectedMoved);
    expect(boardAfter).toStrictEqual({
      ...initialBoard,
      backlog: [
        expectedMoved,
        { ...th.itemAt(initialBoard.backlog, 0), position: 1 },
        { ...th.itemAt(initialBoard.backlog, 2), position: 2 },
      ],
    });
  });

  it('moves a middle item into a column that has items', async () => {
    const itemToMove = th.itemAt(initialBoard.todo, 1);
    const expectedMoved: WorkItem = {
      ...itemToMove,
      state: 'done',
      position: 1,
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    };

    const moved = await service.moveWorkItem({ id: itemToMove.id, state: 'done', position: 1 });
    const boardAfter = await service.getBoard();

    expect(moved).toStrictEqual(expectedMoved);
    expect(boardAfter).toStrictEqual({
      ...initialBoard,
      todo: [th.itemAt(initialBoard.todo, 0), { ...th.itemAt(initialBoard.todo, 2), position: 1 }],
      done: [
        th.itemAt(initialBoard.done, 0),
        expectedMoved,
        { ...th.itemAt(initialBoard.done, 1), position: 2 },
        { ...th.itemAt(initialBoard.done, 2), position: 3 },
      ],
    });
  });

  it('moves an item to the last place when the position is past the end', async () => {
    const itemToMove = th.itemAt(initialBoard.todo, 1);
    const expectedMoved: WorkItem = {
      ...itemToMove,
      state: 'done',
      position: 3,
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    };

    const moved = await service.moveWorkItem({ id: itemToMove.id, state: 'done', position: 99 });
    const boardAfter = await service.getBoard();

    expect(moved).toStrictEqual(expectedMoved);
    expect(boardAfter).toStrictEqual({
      ...initialBoard,
      todo: [th.itemAt(initialBoard.todo, 0), { ...th.itemAt(initialBoard.todo, 2), position: 1 }],
      done: [...initialBoard.done, expectedMoved],
    });
  });

  // Not rejected here: the schema refuses a negative position at the API, and core trusts its input.
  it('treats a negative position as the start of the column', async () => {
    const itemToMove = th.itemAt(initialBoard.todo, 1);
    const expectedMoved: WorkItem = {
      ...itemToMove,
      state: 'done',
      position: 0,
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    };

    const moved = await service.moveWorkItem({ id: itemToMove.id, state: 'done', position: -1 });
    const boardAfter = await service.getBoard();

    expect(moved).toStrictEqual(expectedMoved);
    expect(boardAfter).toStrictEqual({
      ...initialBoard,
      todo: [th.itemAt(initialBoard.todo, 0), { ...th.itemAt(initialBoard.todo, 2), position: 1 }],
      done: [
        expectedMoved,
        { ...th.itemAt(initialBoard.done, 0), position: 1 },
        { ...th.itemAt(initialBoard.done, 1), position: 2 },
        { ...th.itemAt(initialBoard.done, 2), position: 3 },
      ],
    });
  });

  // failure cases
  it('fails to move an item that id does not exist', async () => {
    const result = service.moveWorkItem({
      id: WorkItemIdSchema.parse('non-existent-id'),
      state: 'backlog',
      position: 0,
    });

    await expect(result).rejects.toThrow(NotFoundError);
    await expect(result).rejects.toThrow('Work item non-existent-id not found');

    const after = await service.getBoard();
    expect(after).toStrictEqual(initialBoard);
  });

  it.each<ArchivedCase>([
    { name: 'to another column', state: 'done' },
    { name: 'within its own column', state: 'todo' },
  ])('fails to move an archived item $name', async ({ state }) => {
    const itemToArchive = th.itemAt(initialBoard.todo, 1);
    const archived = await service.archiveWorkItem({ id: itemToArchive.id });
    const boardAfterArchive = await service.getBoard();

    const result = service.moveWorkItem({ id: archived.id, state, position: 0 });

    await expect(result).rejects.toThrow(ConflictError);
    await expect(result).rejects.toThrow(`Work item ${archived.id} is archived`);

    const stored = await repository.get(archived.id);
    const boardAfterMove = await service.getBoard();
    expect(stored).toStrictEqual(archived);
    expect(boardAfterMove).toStrictEqual(boardAfterArchive);
  });
});
