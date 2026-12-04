import { beforeEach, describe, expect, it } from 'vitest';
import type { WorkItemService } from '../src/work-item-service';
import { NotFoundError } from '../src/errors';
import * as th from './test-fixtures';
import { WorkItemIdSchema, type WorkItem } from '@personalkanban/shared';

describe('WorkItemService - update', () => {
  let service: WorkItemService;
  let setNow: (date: Date) => void;
  let wi1: WorkItem;

  beforeEach(async () => {
    ({ service, setNow } = th.makeTestService());
    wi1 = await service.createWorkItem({
      title: 'Item 1',
      notes: 'testNotes',
      state: 'todo',
    });
    setNow(th.FIXED_CLOCK_DATE_ARCHIVED());
  });

  function expectUpdated(updated: WorkItem, original: WorkItem, changes: Partial<WorkItem>): void {
    expect(updated).toStrictEqual({ ...original, ...changes });
  }

  it('updates title only', async () => {
    const updated = await service.updateWorkItem({ id: wi1.id, title: 'Updated Title' });
    expectUpdated(updated, wi1, {
      title: 'Updated Title',
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    });
  });

  it('updates notes only', async () => {
    const updated = await service.updateWorkItem({ id: wi1.id, notes: 'Updated Notes' });
    expectUpdated(updated, wi1, {
      notes: 'Updated Notes',
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    });
  });

  it('updates title and notes', async () => {
    const updated = await service.updateWorkItem({
      id: wi1.id,
      title: 'Updated Title',
      notes: 'Updated Notes',
    });
    expectUpdated(updated, wi1, {
      title: 'Updated Title',
      notes: 'Updated Notes',
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    });
  });

  it('does not update if no changes are provided', async () => {
    const updated = await service.updateWorkItem({ id: wi1.id });
    expectUpdated(updated, wi1, {});
  });

  it('does not update if the same title and notes are provided', async () => {
    const updated = await service.updateWorkItem({
      id: wi1.id,
      title: wi1.title,
      notes: wi1.notes,
    });
    expectUpdated(updated, wi1, {});
  });

  it('clears notes if empty string is provided', async () => {
    const updated = await service.updateWorkItem({ id: wi1.id, notes: '' });
    expectUpdated(updated, wi1, { notes: '', updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED });
  });

  it('board reflects updated work item', async () => {
    await service.updateWorkItem({ id: wi1.id, title: 'Updated Title' });
    const board = await service.getBoard();
    expect(board.todo).toContainEqual({
      ...wi1,
      title: 'Updated Title',
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    });
  });

  // failure cases

  it('throws NotFoundError if the work item does not exist', async () => {
    const nonExistentId = WorkItemIdSchema.parse('non-existent-id');
    const result = service.updateWorkItem({ id: nonExistentId, title: 'Updated Title' });
    await expect(result).rejects.toThrow(NotFoundError);
    await expect(result).rejects.toThrow('Work item non-existent-id not found');
  });
});
