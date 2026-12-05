import { beforeEach, describe, expect, it } from 'vitest';
import type { WorkItemService } from '../src/work-item-service';
import * as th from './test-fixtures';
import { WorkItemIdSchema, type Board, type WorkItem } from '@personalkanban/shared';
import { NotFoundError } from '../src/errors';
import type { WorkItemRepository } from '../src/work-item-repository';

interface ArchiveCase {
  name: string;
  index: number;
}

describe('WorkItemService - archive', () => {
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

  it.each<ArchiveCase>([
    { name: 'first', index: 0 },
    { name: 'middle', index: 1 },
    { name: 'last', index: 2 },
  ])('archives the $name item of a column and closes the gap', async ({ index }) => {
    const itemToArchive = th.itemAt(initialBoard.todo, index);
    // It keeps its state, board number and old position.
    const expectedArchived: WorkItem = {
      ...itemToArchive,
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
      archivedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    };
    // The neighbours are renumbered, but keep their `updatedAt`.
    const expectedTodo = initialBoard.todo
      .toSpliced(index, 1)
      .map((item, position) => ({ ...item, position }));

    const archived = await service.archiveWorkItem({ id: itemToArchive.id });
    const stored = await repository.get(itemToArchive.id);
    const boardAfter = await service.getBoard();

    expect(archived).toStrictEqual(expectedArchived);
    expect(stored).toStrictEqual(expectedArchived);
    expect(boardAfter).toStrictEqual({ ...initialBoard, todo: expectedTodo });
  });

  it('changes nothing when the item is already archived', async () => {
    const itemToArchive = th.itemAt(initialBoard.todo, 1);
    const firstArchived = await service.archiveWorkItem({ id: itemToArchive.id });
    const boardAfterFirst = await service.getBoard();
    setNow(new Date('2026-03-02T03:04:05.000Z'));

    const secondArchived = await service.archiveWorkItem({ id: itemToArchive.id });
    const stored = await repository.get(itemToArchive.id);
    const boardAfterSecond = await service.getBoard();

    expect(secondArchived).toStrictEqual(firstArchived);
    expect(stored).toStrictEqual(firstArchived);
    expect(boardAfterSecond).toStrictEqual(boardAfterFirst);
  });

  // failure cases
  it('fails to archive an item that id does not exist', async () => {
    const result = service.archiveWorkItem({ id: WorkItemIdSchema.parse('non-existent-id') });

    await expect(result).rejects.toThrow(NotFoundError);
    await expect(result).rejects.toThrow('Work item non-existent-id not found');

    const after = await service.getBoard();
    expect(after).toStrictEqual(initialBoard);
  });
});
