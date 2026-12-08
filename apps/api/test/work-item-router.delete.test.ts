import type { Board, WorkItem } from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as th from './test-fixtures';

describe('workItem router - delete', () => {
  let app: FastifyInstance;
  let toDelete: WorkItem;
  let toKeep: WorkItem;
  let initialBoard: Board;
  let initialArchive: WorkItem[];

  // Two archived items, so a test can tell "deleted that one" from "emptied the archive".
  beforeEach(async () => {
    ({ app } = await th.makeTestApp());
    await th.fillBoardWithItems(app);
    const fullBoard = await th.getBoard(app);
    toDelete = await th.archiveItem(app, { id: th.itemAt(fullBoard.todo, 1).id });
    toKeep = await th.archiveItem(app, { id: th.itemAt(fullBoard.done, 0).id });
    initialBoard = await th.getBoard(app);
    initialArchive = await th.getArchived(app);
  });

  afterEach(async () => {
    await app.close();
  });

  it('removes an archived item for good', async () => {
    const deleted = await th.deleteItem(app, { id: toDelete.id });
    const archivedList = await th.getArchived(app);
    const boardAfter = await th.getBoard(app);

    expect(deleted).toStrictEqual(toDelete);
    expect(archivedList).toStrictEqual([toKeep]);
    expect(boardAfter).toStrictEqual(initialBoard);
  });

  // failure cases

  it('refuses to delete an item that is not archived with 409', async () => {
    const { id } = th.itemAt(initialBoard.todo, 0);

    const res = await app.inject({
      method: 'POST',
      cookies: th.SIGNED_IN,
      url: '/trpc/workItem.delete',
      payload: { id },
    });
    const archivedList = await th.getArchived(app);
    const boardAfter = await th.getBoard(app);

    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { message: `Work item ${id} is not archived` } });
    expect(archivedList).toStrictEqual(initialArchive);
    expect(boardAfter).toStrictEqual(initialBoard);
  });

  it('rejects a second delete with 404', async () => {
    const { id } = toDelete;
    await th.deleteItem(app, { id });

    const res = await app.inject({
      method: 'POST',
      cookies: th.SIGNED_IN,
      url: '/trpc/workItem.delete',
      payload: { id },
    });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { message: `Work item ${id} not found` } });
  });

  it.each(th.REJECTED_ID_CASES)('rejects $name with 400', async ({ sent, code }) => {
    const res = await app.inject({
      method: 'POST',
      cookies: th.SIGNED_IN,
      url: '/trpc/workItem.delete',
      payload: sent,
    });
    const archivedList = await th.getArchived(app);

    expect(res.statusCode).toBe(400);
    expect(th.validationIssues(res)).toStrictEqual([{ code, path: ['id'] }]);
    expect(archivedList).toStrictEqual(initialArchive);
  });

  it('rejects an unknown id with 404', async () => {
    const res = await app.inject({
      method: 'POST',
      cookies: th.SIGNED_IN,
      url: '/trpc/workItem.delete',
      payload: { id: 'non-existent-id' },
    });
    const archivedList = await th.getArchived(app);

    expect(res.statusCode).toBe(404);
    // The message too, because a misspelled URL is also a 404.
    expect(res.json()).toMatchObject({ error: { message: 'Work item non-existent-id not found' } });
    expect(archivedList).toStrictEqual(initialArchive);
  });
});
