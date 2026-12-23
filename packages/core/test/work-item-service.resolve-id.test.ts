import { WorkItemIdSchema, WorkItemNumberSchema } from '@personalkanban/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import { NotFoundError } from '../src/errors';
import type { WorkItemService } from '../src/work-item-service';
import * as th from './test-fixtures';

const byNumber = (boardNumber: number) => ({
  boardNumber: WorkItemNumberSchema.parse(boardNumber),
});

describe('WorkItemService - resolveId', () => {
  let service: WorkItemService;

  beforeEach(() => {
    ({ service } = th.makeTestService());
  });

  function create(title: string) {
    return service.createWorkItem({
      categoryId: null,
      size: null,
      assignedTo: null,
      title,
      notes: '',
      state: 'todo',
    });
  }

  it('finds the item with the board number', async () => {
    await create('First');
    const second = await create('Second');

    const result = await service.resolveId(byNumber(2));

    expect(result).toBe(second.id);
  });

  it('finds an archived item too', async () => {
    const item = await create('Gone from the board');
    await service.archiveWorkItem({ id: item.id });

    const result = await service.resolveId(byNumber(1));

    expect(result).toBe(item.id);
  });

  it('names the number it could not find', async () => {
    const result = service.resolveId(byNumber(9));

    await expect(result).rejects.toThrow(new NotFoundError('Work item', 'PK-9'));
  });

  // Whatever uses the id finds out whether it exists.
  it('passes an id on without looking it up', async () => {
    const id = WorkItemIdSchema.parse('no-such-item');

    const result = await service.resolveId({ id });

    expect(result).toBe(id);
  });
});
