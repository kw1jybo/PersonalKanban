import { WorkItemIdSchema, type Board, type WorkItem } from '@personalkanban/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { NotFoundError } from '../src/errors';
import type { WorkItemRepository } from '../src/work-item-repository';
import type { WorkItemService } from '../src/work-item-service';
import * as th from './test-fixtures';

interface RestoreCase {
  name: string;
  index: number;
}

describe('WorkItemService - restore', () => {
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

  it.each<RestoreCase>([
    { name: 'first', index: 0 },
    { name: 'middle', index: 1 },
    { name: 'last', index: 2 },
  ])('restores the $name item to the end of its column', async ({ index }) => {
    const itemToArchive = th.itemAt(initialBoard.todo, index);
    const archived = await service.archiveWorkItem({ id: itemToArchive.id });
    const boardAfterArchive = await service.getBoard();
    setNow(th.FIXED_CLOCK_DATE_RESTORED());
    // It keeps its state and board number. Two items are left in the column, so the end is 2.
    const expectedRestored: WorkItem = {
      ...archived,
      archivedAt: null,
      position: 2,
      updatedAt: th.FIXED_CLOCK_DATE_STRING_RESTORED,
    };

    const restored = await service.restoreWorkItem({ id: archived.id });
    const stored = await repository.get(archived.id);
    const boardAfterRestore = await service.getBoard();

    expect(restored).toStrictEqual(expectedRestored);
    expect(stored).toStrictEqual(expectedRestored);
    expect(boardAfterRestore).toStrictEqual({
      ...boardAfterArchive,
      todo: [...boardAfterArchive.todo, expectedRestored],
    });
  });

  it('restores into an empty column at position 0', async () => {
    // Archived last to first, so the item to restore still has its old position of 2.
    const archivedLast = await service.archiveWorkItem({
      id: th.itemAt(initialBoard.todo, 2).id,
    });
    await service.archiveWorkItem({ id: th.itemAt(initialBoard.todo, 1).id });
    await service.archiveWorkItem({ id: th.itemAt(initialBoard.todo, 0).id });
    setNow(th.FIXED_CLOCK_DATE_RESTORED());
    const expectedRestored: WorkItem = {
      ...archivedLast,
      archivedAt: null,
      position: 0,
      updatedAt: th.FIXED_CLOCK_DATE_STRING_RESTORED,
    };

    const restored = await service.restoreWorkItem({ id: archivedLast.id });
    const boardAfterRestore = await service.getBoard();

    expect(restored).toStrictEqual(expectedRestored);
    expect(boardAfterRestore).toStrictEqual({ ...initialBoard, todo: [expectedRestored] });
  });

  it('changes nothing when the item is not archived', async () => {
    // Not the last item, so a needless restore would move it to the end.
    const activeItem = th.itemAt(initialBoard.todo, 0);
    setNow(th.FIXED_CLOCK_DATE_RESTORED());

    const restored = await service.restoreWorkItem({ id: activeItem.id });
    const stored = await repository.get(activeItem.id);
    const boardAfterRestore = await service.getBoard();

    expect(restored).toStrictEqual(activeItem);
    expect(stored).toStrictEqual(activeItem);
    expect(boardAfterRestore).toStrictEqual(initialBoard);
  });

  it('lets a restored item be updated and moved again', async () => {
    const itemToArchive = th.itemAt(initialBoard.todo, 1);
    await service.archiveWorkItem({ id: itemToArchive.id });
    setNow(th.FIXED_CLOCK_DATE_RESTORED());
    const restored = await service.restoreWorkItem({ id: itemToArchive.id });
    const expectedFinal: WorkItem = {
      ...restored,
      title: 'Updated Title',
      state: 'blocked',
      position: 0,
    };

    await service.updateWorkItem({ id: restored.id, title: 'Updated Title' });
    const moved = await service.moveWorkItem({ id: restored.id, state: 'blocked', position: 0 });
    const boardAfterMove = await service.getBoard();

    expect(moved).toStrictEqual(expectedFinal);
    expect(boardAfterMove.blocked).toStrictEqual([expectedFinal]);
  });

  // failure cases
  it('fails to restore an item that id does not exist', async () => {
    const result = service.restoreWorkItem({ id: WorkItemIdSchema.parse('non-existent-id') });

    await expect(result).rejects.toThrow(NotFoundError);
    await expect(result).rejects.toThrow('Work item non-existent-id not found');

    const after = await service.getBoard();
    expect(after).toStrictEqual(initialBoard);
  });
});
