import type { Kysely } from 'kysely';

// A migration is history: see the note in 001-create-tables.ts.
export async function up(db: Kysely<unknown>): Promise<void> {
  // Null for an item without a category, which every item already stored becomes. No foreign key: the
  // services check that a category exists, and take it off its items before deleting it.
  await db.schema.alterTable('work_items').addColumn('category_id', 'text').execute();
}
