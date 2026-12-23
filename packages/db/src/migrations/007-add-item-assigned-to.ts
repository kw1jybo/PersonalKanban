import type { Kysely } from 'kysely';

// A migration is history: see the note in 001-create-tables.ts.
export async function up(db: Kysely<unknown>): Promise<void> {
  // Null for an item that is not assigned, which every item already stored becomes. No check on the length:
  // SQLite cannot change one without rebuilding the table, and every row is checked by `WorkItemSchema` as it
  // is read.
  await db.schema.alterTable('work_items').addColumn('assigned_to', 'text').execute();
}
