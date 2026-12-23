import { WorkItemIdSchema, type Board } from '@personalkanban/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { ConflictError, NotFoundError } from '../src/errors';
import type { WorkItemRepository } from '../src/work-item-repository';
import type { WorkItemService } from '../src/work-item-service';
import * as th from './test-fixtures';

describe('WorkItemService - delete', () => {
  let repository: WorkItemRepository;
  let service: WorkItemService;
  let initialBoard: Board;

  beforeEach(async () => {
    ({ repository, service } = th.makeTestService());
    await th.fillBoardWithItems(service);
    initialBoard = await service.getBoard();
  });

  it('removes an archived item and returns it', async () => {
    const stays = await service.archiveWorkItem({ id: th.itemAt(initialBoard.todo, 0).id });
    const itemToDelete = await service.archiveWorkItem({ id: th.itemAt(initialBoard.done, 1).id });
    const boardBefore = await service.getBoard();

    const deleted = await service.deleteWorkItem({ id: itemToDelete.id });
    const stored = await repository.get(itemToDelete.id);
    const listed = await service.listArchived();
    const boardAfter = await service.getBoard();

    expect(deleted).toStrictEqual(itemToDelete);
    expect(stored).toBeUndefined();
    expect(listed).toStrictEqual([stays]);
    expect(boardAfter).toStrictEqual(boardBefore);
  });

  it('does not reuse the number of a deleted item', async () => {
    // The highest number: the one most likely to be handed out again.
    const highest = th.itemAt(initialBoard.done, 2);
    await service.archiveWorkItem({ id: highest.id });
    await service.deleteWorkItem({ id: highest.id });

    const created = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Next',
      notes: '',
      state: 'done',
    });

    expect(created.boardNumber).toBe(highest.boardNumber + 1);
  });

  // failure cases
  it('fails to delete an item that is not archived', async () => {
    const activeItem = th.itemAt(initialBoard.todo, 1);

    const result = service.deleteWorkItem({ id: activeItem.id });

    await expect(result).rejects.toThrow(ConflictError);
    await expect(result).rejects.toThrow(`Work item ${activeItem.id} is not archived`);

    const stored = await repository.get(activeItem.id);
    const after = await service.getBoard();
    expect(stored).toStrictEqual(activeItem);
    expect(after).toStrictEqual(initialBoard);
  });

  it('fails to delete an item that id does not exist', async () => {
    const result = service.deleteWorkItem({ id: WorkItemIdSchema.parse('non-existent-id') });

    await expect(result).rejects.toThrow(NotFoundError);
    await expect(result).rejects.toThrow('Work item non-existent-id not found');

    const after = await service.getBoard();
    expect(after).toStrictEqual(initialBoard);
  });

  it('fails to delete an item a second time', async () => {
    const itemToDelete = th.itemAt(initialBoard.todo, 1);
    await service.archiveWorkItem({ id: itemToDelete.id });
    await service.deleteWorkItem({ id: itemToDelete.id });

    const result = service.deleteWorkItem({ id: itemToDelete.id });

    await expect(result).rejects.toThrow(NotFoundError);
    await expect(result).rejects.toThrow(`Work item ${itemToDelete.id} not found`);
  });
});
