import type { Kysely } from 'kysely';

// A migration is history: see the note in 001-create-tables.ts.
export async function up(db: Kysely<unknown>): Promise<void> {
  // Bills left the app (#44). 006 stays, because databases that already ran it record that they did. Anything
  // stored in these two tables goes with them: back up first if it is wanted.
  await db.schema.dropTable('payments').execute();
  await db.schema.dropTable('bills').execute();
}
