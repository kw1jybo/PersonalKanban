import { beforeEach, describe, expect, it } from 'vitest';
import type { WorkItemService } from '../src/work-item-service';
import type { WorkItemRepository } from '../src/work-item-repository';
import * as th from './test-fixtures';
import { BoardSchema } from '@personalkanban/shared';

describe('WorkItemService - getBoard', () => {
  let repository: WorkItemRepository;
  let service: WorkItemService;

  beforeEach(() => {
    ({ repository, service } = th.makeTestService());
  });

  it('returns an empty board when there are no work items', async () => {
    const board = await service.getBoard();
    expect(board).toStrictEqual({
      backlog: [],
      todo: [],
      in_progress: [],
      done: [],
      blocked: [],
    });
  });

  it('column items are in the proper state', async () => {
    const wi1 = th.makeWorkItem({ id: 'item-1', state: 'todo' });
    const wi2 = th.makeWorkItem({ id: 'item-2', state: 'in_progress' });
    const wi3 = th.makeWorkItem({ id: 'item-3', state: 'done' });
    const wi4 = th.makeWorkItem({ id: 'item-4', state: 'blocked' });
    await repository.saveMany([wi1, wi2, wi3, wi4]);
    const board = await service.getBoard();
    expect(board).toStrictEqual({
      backlog: [],
      todo: [wi1],
      in_progress: [wi2],
      blocked: [wi4],
      done: [wi3],
    });
  });

  it('column items are ordered by position', async () => {
    const wi1 = th.makeWorkItem({ id: 'item-1', state: 'todo', position: 7 });
    const wi2 = th.makeWorkItem({ id: 'item-2', state: 'todo', position: 1 });
    await repository.save(wi1);
    await repository.save(wi2);
    const board = await service.getBoard();
    expect(board.todo).toStrictEqual([wi2, wi1]);
  });

  it('archived items are not included in the board', async () => {
    const wi1 = th.makeWorkItem({ id: 'item-1', state: 'todo', archivedAt: null });
    const wi2 = th.makeWorkItem({
      id: 'item-2',
      state: 'todo',
      archivedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    });
    await repository.save(wi1);
    await repository.save(wi2);
    const board = await service.getBoard();
    expect(board.todo).toStrictEqual([wi1]);
  });

  it('board return object safe parses', async () => {
    const wi1 = th.makeWorkItem({ id: 'item-1', state: 'todo' });
    const wi2 = th.makeWorkItem({ id: 'item-2', state: 'in_progress' });
    const wi3 = th.makeWorkItem({ id: 'item-3', state: 'done' });
    const wi4 = th.makeWorkItem({ id: 'item-4', state: 'blocked' });
    await repository.saveMany([wi1, wi2, wi3, wi4]);
    const board = await service.getBoard();
    expect(BoardSchema.safeParse(board).success).toBe(true);
  });
});
