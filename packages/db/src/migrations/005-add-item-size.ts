import type { Kysely } from 'kysely';

// A migration is history: see the note in 001-create-tables.ts.
export async function up(db: Kysely<unknown>): Promise<void> {
  // Null for an item without a size, which every item already stored becomes. No check on the value: SQLite
  // cannot change one without rebuilding the table, and every row is checked by `WorkItemSchema` as it is read.
  await db.schema.alterTable('work_items').addColumn('size', 'text').execute();
}
