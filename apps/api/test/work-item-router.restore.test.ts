import type { Board, WorkItem } from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as th from './test-fixtures';

describe('workItem router - restore', () => {
  let app: FastifyInstance;
  let archived: WorkItem;
  let boardAfterArchive: Board;

  // The middle todo item is archived, and the clock has moved on since.
  beforeEach(async () => {
    let setNow: (date: Date) => void;
    ({ app, setNow } = await th.makeTestApp());
    await th.fillBoardWithItems(app);
    const initialBoard = await th.getBoard(app);
    setNow(th.FIXED_CLOCK_DATE_ARCHIVED());
    archived = await th.archiveItem(app, { id: th.itemAt(initialBoard.todo, 1).id });
    boardAfterArchive = await th.getBoard(app);
    setNow(th.FIXED_CLOCK_DATE_RESTORED());
  });

  afterEach(async () => {
    await app.close();
  });

  it('moves an item from the archive to the end of its column', async () => {
    const expectedRestored: WorkItem = {
      ...archived,
      archivedAt: null,
      position: 2,
      updatedAt: th.FIXED_CLOCK_DATE_STRING_RESTORED,
    };

    const restored = await th.restoreItem(app, { id: archived.id });
    const archivedList = await th.getArchived(app);
    const boardAfter = await th.getBoard(app);

    expect(restored).toStrictEqual(expectedRestored);
    expect(archivedList).toStrictEqual([]);
    expect(boardAfter).toStrictEqual({
      ...boardAfterArchive,
      todo: [...boardAfterArchive.todo, expectedRestored],
    });
  });

  it('changes nothing when the item is not archived', async () => {
    const activeItem = th.itemAt(boardAfterArchive.todo, 0);

    const restored = await th.restoreItem(app, { id: activeItem.id });
    const archivedList = await th.getArchived(app);
    const boardAfter = await th.getBoard(app);

    expect(restored).toStrictEqual(activeItem);
    expect(archivedList).toStrictEqual([archived]);
    expect(boardAfter).toStrictEqual(boardAfterArchive);
  });

  // failure cases

  it.each(th.REJECTED_ID_CASES)('rejects $name with 400', async ({ sent, code }) => {
    const res = await app.inject({
      method: 'POST',
      cookies: th.SIGNED_IN,
      url: '/trpc/workItem.restore',
      payload: sent,
    });
    const boardAfter = await th.getBoard(app);

    expect(res.statusCode).toBe(400);
    expect(th.validationIssues(res)).toStrictEqual([{ code, path: ['id'] }]);
    expect(boardAfter).toStrictEqual(boardAfterArchive);
  });

  it('rejects an unknown id with 404', async () => {
    const res = await app.inject({
      method: 'POST',
      cookies: th.SIGNED_IN,
      url: '/trpc/workItem.restore',
      payload: { id: 'non-existent-id' },
    });
    const boardAfter = await th.getBoard(app);

    expect(res.statusCode).toBe(404);
    // The message too, because a misspelled URL is also a 404.
    expect(res.json()).toMatchObject({ error: { message: 'Work item non-existent-id not found' } });
    expect(boardAfter).toStrictEqual(boardAfterArchive);
  });
});
