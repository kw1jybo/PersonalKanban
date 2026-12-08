import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describeUserRepository } from '@personalkanban/core/user-repository-contract';
import { PasswordHashSchema, UserIdSchema, type User } from '@personalkanban/shared';
import { sql } from 'kysely';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { migrateToLatest, openDatabase, SqliteUserRepository, type Db } from '../src';

const user: User = {
  id: UserIdSchema.parse('user-1'),
  username: 'ada',
  passwordHash: PasswordHashSchema.parse('a-hash'),
};

async function openRepository(filename: string) {
  const db = openDatabase(filename);
  await migrateToLatest(db);
  return { db, repository: new SqliteUserRepository(db) };
}

describeUserRepository('SqliteUserRepository', async () => {
  const { db, repository } = await openRepository(':memory:');
  return { repository, dispose: () => db.destroy() };
});

describe('SqliteUserRepository when the database objects', () => {
  let db: Db;
  let repository: SqliteUserRepository;

  beforeEach(async () => {
    ({ db, repository } = await openRepository(':memory:'));
  });

  afterEach(async () => {
    await db.destroy();
  });

  it('keeps the old account when the new one is refused', async () => {
    await repository.save(user);

    // The table does not allow a missing username, so the insert fails after the old row has been deleted.
    const saving = repository.save({ ...user, username: null as never });

    await expect(saving).rejects.toThrow(/NOT NULL constraint failed/);
    const stored = await repository.get();
    expect(stored).toStrictEqual(user);
  });

  it.each(['username', 'password_hash'])('throws when the stored %s is empty', async (column) => {
    await repository.save(user);
    // The table allows an empty string; `UserSchema` does not.
    await sql`update users set ${sql.ref(column)} = ''`.execute(db);

    const reading = repository.get();

    await expect(reading).rejects.toThrow(/too_small/);
  });
});

describe('SqliteUserRepository on a file', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'personalkanban-'));
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it('still has the account after the database is closed and opened again', async () => {
    const filename = join(directory, 'kanban.db');
    const first = await openRepository(filename);
    await first.repository.save(user);
    await first.db.destroy();

    const second = await openRepository(filename);
    const stored = await second.repository.get();
    await second.db.destroy();

    expect(stored).toStrictEqual(user);
  });
});
