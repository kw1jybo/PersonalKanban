import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describeSessionRepository } from '@personalkanban/core/session-repository-contract';
import { TokenHashSchema, UserIdSchema, type Session } from '@personalkanban/shared';
import { sql } from 'kysely';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { migrateToLatest, openDatabase, SqliteSessionRepository, type Db } from '../src';

const session: Session = {
  tokenHash: TokenHashSchema.parse('hash-1'),
  userId: UserIdSchema.parse('user-1'),
  expiresAt: '2026-02-01T03:04:05.000Z',
};

async function openRepository(filename: string) {
  const db = openDatabase(filename);
  await migrateToLatest(db);
  return { db, repository: new SqliteSessionRepository(db) };
}

describeSessionRepository('SqliteSessionRepository', async () => {
  const { db, repository } = await openRepository(':memory:');
  return { repository, dispose: () => db.destroy() };
});

describe('SqliteSessionRepository when the database is damaged', () => {
  let db: Db;
  let repository: SqliteSessionRepository;

  beforeEach(async () => {
    ({ db, repository } = await openRepository(':memory:'));
  });

  afterEach(async () => {
    await db.destroy();
  });

  // The table allows any text; `SessionSchema` does not.
  it.each([
    ['user_id', '', /userId/],
    ['expires_at', 'tomorrow', /expiresAt/],
  ])('throws when the stored %s is "%s"', async (column, value, message) => {
    await repository.save(session);
    await sql`update sessions set ${sql.ref(column)} = ${value}`.execute(db);

    const reading = repository.get(session.tokenHash);

    await expect(reading).rejects.toThrow(message);
  });
});

describe('SqliteSessionRepository on a file', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'personalkanban-'));
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it('still has the session after the database is closed and opened again', async () => {
    const filename = join(directory, 'kanban.db');
    const first = await openRepository(filename);
    await first.repository.save(session);
    await first.db.destroy();

    const second = await openRepository(filename);
    const stored = await second.repository.get(session.tokenHash);
    await second.db.destroy();

    expect(stored).toStrictEqual(session);
  });
});
