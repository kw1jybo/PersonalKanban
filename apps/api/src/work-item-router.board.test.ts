import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, it } from 'vitest';
import * as th from './test-fixtures';

describe('workItem router - board', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    ({ app } = await th.makeTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  it('returns every state with no items on a new server', async () => {
    await th.expectEmptyBoard(app);
  });
});
