import type { Board } from '@personalkanban/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as th from './test-fixtures';

describe('workItem router - archived', () => {
  let app: FastifyInstance;
  let initialBoard: Board;
  let setNow: (date: Date) => void;

  beforeEach(async () => {
    ({ app, setNow } = await th.makeTestApp());
    await th.fillBoardWithItems(app);
    initialBoard = await th.getBoard(app);
  });

  afterEach(async () => {
    await app.close();
  });

  it('is an empty list when nothing is archived', async () => {
    const res = await app.inject({
      method: 'GET',
      cookies: th.SIGNED_IN,
      url: '/trpc/workItem.archived',
    });

    expect(res.statusCode).toBe(200);
    expect(th.resultData(res)).toStrictEqual([]);
  });

  // The full ordering rules are tested in `core`; this checks the order survives the trip.
  it('lists the most recently archived first', async () => {
    setNow(th.FIXED_CLOCK_DATE_ARCHIVED());
    const older = await th.archiveItem(app, { id: th.itemAt(initialBoard.done, 0).id });
    setNow(th.FIXED_CLOCK_DATE_RESTORED());
    const newer = await th.archiveItem(app, { id: th.itemAt(initialBoard.backlog, 0).id });

    const archivedList = await th.getArchived(app);

    expect(archivedList).toStrictEqual([newer, older]);
  });
});
