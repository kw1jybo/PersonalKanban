import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { backupDatabase } from '../src/backup';
import { openDatabase } from '../src/database';
import { migrateToLatest } from '../src/migrate';
import { SqliteWorkItemRepository } from '../src/sqlite-work-item-repository';
import * as th from './test-fixtures';

describe('backupDatabase', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'personalkanban-'));
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  async function open(filename: string) {
    const db = openDatabase(filename);
    await migrateToLatest(db);
    return { db, repository: new SqliteWorkItemRepository(db) };
  }

  it('copies the items while the database is still open', async () => {
    const source = join(directory, 'kanban.db');
    const copy = join(directory, 'copy.db');
    const live = await open(source);
    const item = th.makeWorkItem();
    await live.repository.save(item);

    await backupDatabase(source, copy);
    await live.db.destroy();
    const restored = await open(copy);
    const items = await restored.repository.list({ archived: false });
    await restored.db.destroy();

    expect(items).toStrictEqual([item]);
  });

  it('fails for a database that is not there, and makes neither file', async () => {
    const source = join(directory, 'missing.db');
    const copy = join(directory, 'copy.db');

    const backingUp = backupDatabase(source, copy);

    await expect(backingUp).rejects.toThrow('unable to open database file');
    expect([existsSync(source), existsSync(copy)]).toEqual([false, false]);
  });
});
