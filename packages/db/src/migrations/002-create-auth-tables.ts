import type { Kysely } from 'kysely';

// A migration is history: see the note in 001-create-tables.ts.
export async function up(db: Kysely<unknown>): Promise<void> {
  // At most one row. The repository keeps it that way: saving an account replaces the one there.
  await db.schema
    .createTable('users')
    .addColumn('id', 'text', (column) => column.primaryKey())
    .addColumn('username', 'text', (column) => column.notNull())
    .addColumn('password_hash', 'text', (column) => column.notNull())
    .execute();

  // No foreign key to `users`: the service checks that a session's user is the account, and signs every
  // session out when the password changes.
  await db.schema
    .createTable('sessions')
    .addColumn('token_hash', 'text', (column) => column.primaryKey())
    .addColumn('user_id', 'text', (column) => column.notNull())
    .addColumn('expires_at', 'text', (column) => column.notNull())
    .execute();
}
