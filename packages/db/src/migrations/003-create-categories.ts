import { sql, type Kysely } from 'kysely';

// A migration is history: see the note in 001-create-tables.ts.
export async function up(db: Kysely<unknown>): Promise<void> {
  // No check on the colour: SQLite cannot change one without rebuilding the table, and every row is checked
  // by `CategorySchema` as it is read.
  await db.schema
    .createTable('categories')
    .addColumn('id', 'text', (column) => column.primaryKey())
    .addColumn('name', 'text', (column) => column.notNull())
    .addColumn('colour', 'text', (column) => column.notNull())
    .execute();

  // The service checks this first, with a message for the user. The index is the last line of defence.
  await sql`create unique index categories_name on categories (name collate nocase)`.execute(db);
}
