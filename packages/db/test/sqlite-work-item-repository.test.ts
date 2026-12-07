import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describeWorkItemRepository } from '@personalkanban/core/repository-contract';
import { sql } from 'kysely';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { migrateToLatest, openDatabase, SqliteWorkItemRepository, type Db } from '../src';
import * as th from './test-fixtures';

/** What an app does at startup: open the database, bring it up to date, and build the repository. */
async function openRepository(filename: string) {
  const db = openDatabase(filename);
  await migrateToLatest(db);
  return { db, repository: new SqliteWorkItemRepository(db) };
}

describeWorkItemRepository('SqliteWorkItemRepository', async () => {
  const { db, repository } = await openRepository(':memory:');
  return { repository, dispose: () => db.destroy() };
});

// What only a database does. The in-memory repository cannot refuse an item or hold a damaged one.
describe('SqliteWorkItemRepository when the database objects', () => {
  let db: Db;
  let repository: SqliteWorkItemRepository;

  beforeEach(async () => {
    ({ db, repository } = await openRepository(':memory:'));
  });

  afterEach(async () => {
    await db.destroy();
  });

  it('saves nothing from saveMany when one item is refused', async () => {
    const existing = th.makeWorkItem();
    await repository.save(existing);
    const changed = { ...existing, title: 'Changed' };
    const added = th.makeWorkItem({ id: 'item-2', boardNumber: 2 });
    // Last, so that the other two are already written when it fails.
    const clashing = th.makeWorkItem({ id: 'item-3', boardNumber: existing.boardNumber });

    const saving = repository.saveMany([changed, added, clashing]);

    await expect(saving).rejects.toThrow(/UNIQUE constraint failed/);
    const items = await repository.list({ archived: false });
    expect(items).toStrictEqual([existing]);
  });

  it.each([
    ['get', () => repository.get(th.makeWorkItem().id)],
    ['list', () => repository.list({ archived: false })],
  ])('throws from %s when a row is not a valid work item', async (_, read) => {
    await repository.save(th.makeWorkItem());
    // The table allows a negative position; `WorkItemSchema` does not.
    await sql`update work_items set position = -1`.execute(db);

    const reading = read();

    await expect(reading).rejects.toThrow(/position/);
  });
});

// What `:memory:` cannot show: that anything is really written down.
describe('SqliteWorkItemRepository on a file', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'personalkanban-'));
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it('keeps its items and its counter after the database is closed and opened again', async () => {
    const filename = join(directory, 'kanban.db');
    const first = await openRepository(filename);
    const item = { ...th.makeWorkItem(), boardNumber: await first.repository.nextBoardNumber() };
    await first.repository.save(item);
    await first.db.destroy();

    const second = await openRepository(filename);
    const items = await second.repository.list({ archived: false });
    const nextNumber = await second.repository.nextBoardNumber();
    await second.db.destroy();

    expect(items).toStrictEqual([item]);
    expect(nextNumber).toBe(2);
  });
});
