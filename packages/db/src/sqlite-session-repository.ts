import type { SessionRepository } from '@personalkanban/core';
import { SessionSchema, type Session, type TokenHash } from '@personalkanban/shared';
import type { Db } from './database';

/** Sessions kept in SQLite. The database must already be migrated, and whoever opened it closes it. */
export class SqliteSessionRepository implements SessionRepository {
  constructor(private readonly db: Db) {}

  async get(tokenHash: TokenHash): Promise<Session | undefined> {
    const row = await this.db
      .selectFrom('sessions')
      .selectAll()
      .where('tokenHash', '=', tokenHash)
      .executeTakeFirst();
    return row === undefined ? undefined : SessionSchema.parse(row);
  }

  async save(session: Session): Promise<void> {
    await this.db
      .insertInto('sessions')
      .values(session)
      .onConflict((conflict) => conflict.column('tokenHash').doUpdateSet(session))
      .execute();
  }

  async delete(tokenHash: TokenHash): Promise<void> {
    await this.db.deleteFrom('sessions').where('tokenHash', '=', tokenHash).execute();
  }

  async deleteAll(): Promise<void> {
    await this.db.deleteFrom('sessions').execute();
  }
}
