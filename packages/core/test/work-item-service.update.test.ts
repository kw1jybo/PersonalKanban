import { beforeEach, describe, expect, it } from 'vitest';
import type { WorkItemService } from '../src/work-item-service';
import { ConflictError, NotFoundError } from '../src/errors';
import * as th from './test-fixtures';
import { WorkItemIdSchema, type UpdateWorkItemInput, type WorkItem } from '@personalkanban/shared';
import type { WorkItemRepository } from '../src/work-item-repository';

interface ArchivedCase {
  name: string;
  changes: Omit<UpdateWorkItemInput, 'id'>;
}

describe('WorkItemService - update', () => {
  let repository: WorkItemRepository;
  let service: WorkItemService;
  let setNow: (date: Date) => void;
  let wi1: WorkItem;

  beforeEach(async () => {
    ({ repository, service, setNow } = th.makeTestService());
    wi1 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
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

  // A size-only change must not be mistaken for "nothing changed" and skipped.
  it('sets a size when it is the only change', async () => {
    const updated = await service.updateWorkItem({ id: wi1.id, size: 'medium' });

    expectUpdated(updated, wi1, {
      size: 'medium',
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    });
    expect(await repository.get(wi1.id)).toStrictEqual(updated);
  });

  it('changes a size to another size', async () => {
    const sized = await service.updateWorkItem({ id: wi1.id, size: 'small' });
    setNow(th.FIXED_CLOCK_DATE_RESTORED());

    const updated = await service.updateWorkItem({ id: wi1.id, size: 'x-large' });

    expectUpdated(updated, sized, {
      size: 'x-large',
      updatedAt: th.FIXED_CLOCK_DATE_STRING_RESTORED,
    });
  });

  it('takes the size away when null is sent', async () => {
    await service.updateWorkItem({ id: wi1.id, size: 'large' });
    setNow(th.FIXED_CLOCK_DATE_RESTORED());

    const updated = await service.updateWorkItem({ id: wi1.id, size: null });

    expect(updated.size).toBeNull();
    expect(updated.updatedAt).toBe(th.FIXED_CLOCK_DATE_STRING_RESTORED);
    expect(await repository.get(wi1.id)).toStrictEqual(updated);
  });

  it('keeps the size when it is not sent', async () => {
    const sized = await service.updateWorkItem({ id: wi1.id, size: 'large' });
    setNow(th.FIXED_CLOCK_DATE_RESTORED());

    const updated = await service.updateWorkItem({ id: wi1.id, title: 'Updated Title' });

    expectUpdated(updated, sized, {
      title: 'Updated Title',
      updatedAt: th.FIXED_CLOCK_DATE_STRING_RESTORED,
    });
    expect(updated.size).toBe('large');
  });

  it('does not update if the same size is provided', async () => {
    const sized = await service.updateWorkItem({ id: wi1.id, size: 'large' });
    setNow(th.FIXED_CLOCK_DATE_RESTORED());

    const updated = await service.updateWorkItem({ id: wi1.id, size: 'large' });

    expectUpdated(updated, sized, {});
  });

  it('does not update if null is sent for an item that has no size', async () => {
    const updated = await service.updateWorkItem({ id: wi1.id, size: null });

    expectUpdated(updated, wi1, {});
  });

  // Who it is for alone must not be mistaken for "nothing changed" and skipped.
  it('sets who the item is for when it is the only change', async () => {
    const updated = await service.updateWorkItem({ id: wi1.id, assignedTo: 'Sam' });

    expectUpdated(updated, wi1, {
      assignedTo: 'Sam',
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    });
    expect(await repository.get(wi1.id)).toStrictEqual(updated);
  });

  it('changes who the item is for', async () => {
    const assigned = await service.updateWorkItem({ id: wi1.id, assignedTo: 'Sam' });
    setNow(th.FIXED_CLOCK_DATE_RESTORED());

    const updated = await service.updateWorkItem({ id: wi1.id, assignedTo: 'Alex' });

    expectUpdated(updated, assigned, {
      assignedTo: 'Alex',
      updatedAt: th.FIXED_CLOCK_DATE_STRING_RESTORED,
    });
  });

  it('takes the assignee away when null is sent', async () => {
    await service.updateWorkItem({ id: wi1.id, assignedTo: 'Sam' });
    setNow(th.FIXED_CLOCK_DATE_RESTORED());

    const updated = await service.updateWorkItem({ id: wi1.id, assignedTo: null });

    expect(updated.assignedTo).toBeNull();
    expect(updated.updatedAt).toBe(th.FIXED_CLOCK_DATE_STRING_RESTORED);
    expect(await repository.get(wi1.id)).toStrictEqual(updated);
  });

  it('keeps the assignee when it is not sent', async () => {
    const assigned = await service.updateWorkItem({ id: wi1.id, assignedTo: 'Sam' });
    setNow(th.FIXED_CLOCK_DATE_RESTORED());

    const updated = await service.updateWorkItem({ id: wi1.id, title: 'Updated Title' });

    expectUpdated(updated, assigned, {
      title: 'Updated Title',
      updatedAt: th.FIXED_CLOCK_DATE_STRING_RESTORED,
    });
    expect(updated.assignedTo).toBe('Sam');
  });

  it('does not update if the same assignee is provided', async () => {
    const assigned = await service.updateWorkItem({ id: wi1.id, assignedTo: 'Sam' });
    setNow(th.FIXED_CLOCK_DATE_RESTORED());

    const updated = await service.updateWorkItem({ id: wi1.id, assignedTo: 'Sam' });

    expectUpdated(updated, assigned, {});
  });

  it('does not update if null is sent for an item that is not assigned', async () => {
    const updated = await service.updateWorkItem({ id: wi1.id, assignedTo: null });

    expectUpdated(updated, wi1, {});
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

  // 'no changes' matters: the refusal must come before the "nothing to do" early return.
  it.each<ArchivedCase>([
    { name: 'a new title', changes: { title: 'Updated Title' } },
    { name: 'new notes', changes: { notes: 'Updated Notes' } },
    { name: 'a new size', changes: { size: 'large' } },
    { name: 'a new assignee', changes: { assignedTo: 'Sam' } },
    { name: 'no changes', changes: {} },
  ])('throws ConflictError for $name on an archived item', async ({ changes }) => {
    const archived = await service.archiveWorkItem({ id: wi1.id });

    const result = service.updateWorkItem({ id: wi1.id, ...changes });

    await expect(result).rejects.toThrow(ConflictError);
    await expect(result).rejects.toThrow(`Work item ${wi1.id} is archived`);

    const stored = await repository.get(wi1.id);
    expect(stored).toStrictEqual(archived);
  });
});
