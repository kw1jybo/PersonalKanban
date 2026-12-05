import type { Board, WorkItem } from '@personalkanban/shared';
import { beforeEach, describe, expect, it } from 'vitest';
import type { WorkItemService } from '../src/work-item-service';
import * as th from './test-fixtures';

describe('WorkItemService - list archived', () => {
  let service: WorkItemService;
  let setNow: (date: Date) => void;
  let initialBoard: Board;

  beforeEach(async () => {
    ({ service, setNow } = th.makeTestService());
    await th.fillBoardWithItems(service);
    initialBoard = await service.getBoard();
  });

  /** Archives the item with the clock set to `date`, and returns it as archived. */
  async function archiveAt(item: WorkItem, date: Date): Promise<WorkItem> {
    setNow(date);
    return service.archiveWorkItem({ id: item.id });
  }

  it('is empty when nothing is archived', async () => {
    const listed = await service.listArchived();

    expect(listed).toStrictEqual([]);
  });

  it('lists the most recently archived first', async () => {
    // The order archived, the board numbers and the expected order all differ.
    const oldest = await archiveAt(th.itemAt(initialBoard.todo, 1), th.FIXED_CLOCK_DATE_ARCHIVED());
    const newest = await archiveAt(
      th.itemAt(initialBoard.backlog, 0),
      new Date('2026-04-02T03:04:05.000Z'),
    );
    const middle = await archiveAt(th.itemAt(initialBoard.done, 2), th.FIXED_CLOCK_DATE_RESTORED());

    const listed = await service.listArchived();

    expect(listed).toStrictEqual([newest, middle, oldest]);
  });

  it('orders items archived at the same time by board number, highest first', async () => {
    const sameTime = th.FIXED_CLOCK_DATE_ARCHIVED();
    const second = await archiveAt(th.itemAt(initialBoard.backlog, 1), sameTime);
    const highest = await archiveAt(th.itemAt(initialBoard.todo, 2), sameTime);
    const lowest = await archiveAt(th.itemAt(initialBoard.backlog, 0), sameTime);

    const listed = await service.listArchived();

    expect(listed).toStrictEqual([highest, second, lowest]);
  });

  it('leaves out an item that has been restored', async () => {
    const stays = await archiveAt(th.itemAt(initialBoard.todo, 0), th.FIXED_CLOCK_DATE_ARCHIVED());
    const goesBack = await archiveAt(
      th.itemAt(initialBoard.todo, 1),
      th.FIXED_CLOCK_DATE_ARCHIVED(),
    );
    await service.restoreWorkItem({ id: goesBack.id });

    const listed = await service.listArchived();

    expect(listed).toStrictEqual([stays]);
  });
});
