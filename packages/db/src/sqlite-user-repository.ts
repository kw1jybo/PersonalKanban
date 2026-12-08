import type { UserRepository } from '@personalkanban/core';
import { UserSchema, type User } from '@personalkanban/shared';
import type { Db } from './database';

/** The account kept in SQLite. The database must already be migrated, and whoever opened it closes it. */
export class SqliteUserRepository implements UserRepository {
  constructor(private readonly db: Db) {}

  async get(): Promise<User | undefined> {
    const row = await this.db.selectFrom('users').selectAll().executeTakeFirst();
    return row === undefined ? undefined : UserSchema.parse(row);
  }

  async save(user: User): Promise<void> {
    // There is one account, so whatever is there goes, whether or not it has the same id. One transaction,
    // so a failed insert leaves the old account in place.
    await this.db.transaction().execute(async (transaction) => {
      await transaction.deleteFrom('users').execute();
      await transaction.insertInto('users').values(user).execute();
    });
  }
}
