import type { Board, WorkItem } from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as th from './test-fixtures';

describe('workItem router - archive', () => {
  let app: FastifyInstance;
  let initialBoard: Board;
  let setNow: (date: Date) => void;

  beforeEach(async () => {
    ({ app, setNow } = await th.makeTestApp());
    await th.fillBoardWithItems(app);
    initialBoard = await th.getBoard(app);
    setNow(th.FIXED_CLOCK_DATE_ARCHIVED());
  });

  afterEach(async () => {
    await app.close();
  });

  it('moves an item from the board to the archive', async () => {
    const itemToArchive = th.itemAt(initialBoard.todo, 1);
    const expectedArchived: WorkItem = {
      ...itemToArchive,
      updatedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
      archivedAt: th.FIXED_CLOCK_DATE_STRING_ARCHIVED,
    };

    const archived = await th.archiveItem(app, { id: itemToArchive.id });
    const archivedList = await th.getArchived(app);
    const boardAfter = await th.getBoard(app);

    expect(archived).toStrictEqual(expectedArchived);
    expect(archivedList).toStrictEqual([expectedArchived]);
    expect(boardAfter).toStrictEqual({
      ...initialBoard,
      todo: [th.itemAt(initialBoard.todo, 0), { ...th.itemAt(initialBoard.todo, 2), position: 1 }],
    });
  });

  it('changes nothing when the item is already archived', async () => {
    const { id } = th.itemAt(initialBoard.todo, 1);
    const firstArchived = await th.archiveItem(app, { id });
    setNow(th.FIXED_CLOCK_DATE_RESTORED());

    const secondArchived = await th.archiveItem(app, { id });
    const archivedList = await th.getArchived(app);

    expect(secondArchived).toStrictEqual(firstArchived);
    expect(archivedList).toStrictEqual([firstArchived]);
  });

  // failure cases

  interface ArchivedCase {
    mutation: 'update' | 'move';
    changes: object;
  }

  it.each<ArchivedCase>([
    { mutation: 'update', changes: { title: 'Updated Title' } },
    { mutation: 'move', changes: { state: 'done', position: 0 } },
  ])('refuses to $mutation an archived item with 409', async ({ mutation, changes }) => {
    const { id } = th.itemAt(initialBoard.todo, 1);
    const archived = await th.archiveItem(app, { id });
    const boardBefore = await th.getBoard(app);

    const res = await app.inject({
      method: 'POST',
      cookies: th.SIGNED_IN,
      url: `/trpc/workItem.${mutation}`,
      payload: { id, ...changes },
    });
    const archivedList = await th.getArchived(app);
    const boardAfter = await th.getBoard(app);

    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { message: `Work item ${id} is archived` } });
    expect(archivedList).toStrictEqual([archived]);
    expect(boardAfter).toStrictEqual(boardBefore);
  });

  it.each(th.REJECTED_ID_CASES)('rejects $name with 400', async ({ sent, code }) => {
    const res = await app.inject({
      method: 'POST',
      cookies: th.SIGNED_IN,
      url: '/trpc/workItem.archive',
      payload: sent,
    });
    const boardAfter = await th.getBoard(app);

    expect(res.statusCode).toBe(400);
    expect(th.validationIssues(res)).toStrictEqual([{ code, path: ['id'] }]);
    expect(boardAfter).toStrictEqual(initialBoard);
  });

  it('rejects an unknown id with 404', async () => {
    const res = await app.inject({
      method: 'POST',
      cookies: th.SIGNED_IN,
      url: '/trpc/workItem.archive',
      payload: { id: 'non-existent-id' },
    });
    const boardAfter = await th.getBoard(app);

    expect(res.statusCode).toBe(404);
    // The message too, because a misspelled URL is also a 404.
    expect(res.json()).toMatchObject({ error: { message: 'Work item non-existent-id not found' } });
    expect(boardAfter).toStrictEqual(initialBoard);
  });
});
