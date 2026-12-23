import { beforeEach, describe, expect, it } from 'vitest';
import type { WorkItemService } from '../src/work-item-service';
import type { WorkItemRepository } from '../src/work-item-repository';
import * as th from './test-fixtures';
import { WorkItemSchema, WorkItemSizeSchema, WorkItemStateSchema } from '@personalkanban/shared';

describe('WorkItemService', () => {
  let repository: WorkItemRepository;
  let service: WorkItemService;

  beforeEach(() => {
    ({ repository, service } = th.makeTestService());
  });

  it.each(WorkItemStateSchema.options)(
    'work items created are incremented in position for state %s',
    async (state) => {
      const wi1 = await service.createWorkItem({
        categoryId: null,
        size: null,
        assignedTo: null,
        title: 'Item 1',
        notes: '',
        state: state,
      });
      const wi2 = await service.createWorkItem({
        categoryId: null,
        size: null,
        assignedTo: null,
        title: 'Item 2',
        notes: '',
        state: state,
      });
      const wi3 = await service.createWorkItem({
        categoryId: null,
        size: null,
        assignedTo: null,
        title: 'Item 3',
        notes: '',
        state: state,
      });
      expect(wi1.position).toBe(0);
      expect(wi2.position).toBe(1);
      expect(wi3.position).toBe(2);
    },
  );

  it('work items created in columns start at position 0', async () => {
    const wi1 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 1',
      notes: '',
      state: 'todo',
    });
    const wi2 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 2',
      notes: '',
      state: 'in_progress',
    });
    const wi3 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 3',
      notes: '',
      state: 'done',
    });
    const wi4 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 4',
      notes: '',
      state: 'blocked',
    });
    const wi5 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 5',
      notes: '',
      state: 'backlog',
    });
    expect(wi1.position).toBe(0);
    expect(wi2.position).toBe(0);
    expect(wi3.position).toBe(0);
    expect(wi4.position).toBe(0);
    expect(wi5.position).toBe(0);
  });

  it.each(WorkItemStateSchema.options)(
    'work items created are incremented in position for state %s, even if one is archived',
    async (state) => {
      const wi1 = await service.createWorkItem({
        categoryId: null,
        size: null,
        assignedTo: null,
        title: 'Item 1',
        notes: '',
        state: state,
      });
      const wi2 = await service.createWorkItem({
        categoryId: null,
        size: null,
        assignedTo: null,
        title: 'Item 2',
        notes: '',
        state: state,
      });
      const wi3 = await service.createWorkItem({
        categoryId: null,
        size: null,
        assignedTo: null,
        title: 'Item 3',
        notes: '',
        state: state,
      });
      // TODO(2e): archive through the service once it exists, instead of saving directly.
      await repository.save({ ...wi2, archivedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED });
      const wi4 = await service.createWorkItem({
        categoryId: null,
        size: null,
        assignedTo: null,
        title: 'Item 4',
        notes: '',
        state: state,
      });
      expect(wi1.position).toBe(0);
      expect(wi2.position).toBe(1);
      expect(wi3.position).toBe(2);
      expect(wi4.position).toBe(3);
    },
  );

  it('copies the input, starts unarchived and uses the clock for both timestamps', async () => {
    const wi1 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 1',
      notes: 'testNotes',
      state: 'todo',
    });
    expect(wi1.archivedAt).toBeNull();
    expect(wi1.title).toEqual('Item 1');
    expect(wi1.notes).toEqual('testNotes');
    expect(wi1.state).toEqual('todo');
    expect(wi1.createdAt).toBe(th.FIXED_CLOCK_DATE_STRING);
    expect(wi1.updatedAt).toBe(th.FIXED_CLOCK_DATE_STRING);
  });

  it.each(WorkItemSizeSchema.options)('keeps the size %s an item is created with', async (size) => {
    const created = await service.createWorkItem({
      categoryId: null,
      size,
      assignedTo: null,
      title: 'Item 1',
      notes: '',
      state: 'todo',
    });

    expect(created.size).toBe(size);
    expect(await repository.get(created.id)).toStrictEqual(created);
  });

  it('starts without a size when none is given', async () => {
    const created = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 1',
      notes: '',
      state: 'todo',
    });

    expect(created.size).toBeNull();
  });

  it('keeps who an item is created for', async () => {
    const created = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: 'Sam',
      title: 'Item 1',
      notes: '',
      state: 'todo',
    });

    expect(created.assignedTo).toBe('Sam');
    expect(await repository.get(created.id)).toStrictEqual(created);
  });

  it('starts unassigned when no one is given', async () => {
    const created = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 1',
      notes: '',
      state: 'todo',
    });

    expect(created.assignedTo).toBeNull();
  });

  it('two items with the same title get different ids and numbers', async () => {
    const wi1 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 1',
      notes: 'testNotes',
      state: 'todo',
    });
    const wi2 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 1',
      notes: 'testNotes',
      state: 'todo',
    });
    expect(wi1.id).toEqual('id-1');
    expect(wi2.id).toEqual('id-2');
    expect(wi1.id).not.toEqual(wi2.id);
    expect(wi1.boardNumber).not.toEqual(wi2.boardNumber);
  });

  it('numbers items 1, 2, 3 across the whole board, not per column', async () => {
    const wi1 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 1',
      notes: '',
      state: 'todo',
    });
    const wi2 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 2',
      notes: '',
      state: 'done',
    });
    const wi3 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 3',
      notes: '',
      state: 'todo',
    });
    expect(wi1.boardNumber).toBe(1);
    expect(wi2.boardNumber).toBe(2);
    expect(wi3.boardNumber).toBe(3);
  });

  it('does not reuse the number of an archived item', async () => {
    const wi1 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 1',
      notes: '',
      state: 'todo',
    });
    const wi2 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 2',
      notes: '',
      state: 'todo',
    });
    // TODO(2e): archive through the service once it exists, instead of saving directly.
    await repository.save({ ...wi1, archivedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED });
    const wi3 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 3',
      notes: '',
      state: 'todo',
    });
    expect(wi2.boardNumber).toBe(2);
    expect(wi3.boardNumber).toBe(3);
  });

  it('returns an item that passes WorkItemSchema', async () => {
    const wi1 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 1',
      notes: 'testNotes',
      state: 'todo',
    });
    expect(WorkItemSchema.safeParse(wi1).success).toBe(true);
  });

  it('saves the item so getBoard returns it', async () => {
    const wi1 = await service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title: 'Item 1',
      notes: 'testNotes',
      state: 'todo',
    });
    const board = await service.getBoard();
    expect(board.todo).toContainEqual(wi1);
  });
});
