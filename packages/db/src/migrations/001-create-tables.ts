import { sql, type Kysely } from 'kysely';

// A migration is history: it describes the database as it was at one moment, so it never reads the live
// schema from `shared`. The list of states below is a copy on purpose. If the states change later, a new
// migration changes the table, and this one stays as it was.
//
// The database is typed `unknown` because it has no fixed shape yet: it is whatever the migrations so far
// have made it.
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('work_items')
    .addColumn('id', 'text', (column) => column.primaryKey())
    .addColumn('board_number', 'integer', (column) => column.notNull().unique())
    .addColumn('title', 'text', (column) => column.notNull())
    .addColumn('notes', 'text', (column) => column.notNull())
    .addColumn('state', 'text', (column) =>
      column.notNull().check(sql`state in ('backlog', 'todo', 'in_progress', 'blocked', 'done')`),
    )
    .addColumn('position', 'integer', (column) => column.notNull())
    .addColumn('created_at', 'text', (column) => column.notNull())
    .addColumn('updated_at', 'text', (column) => column.notNull())
    // Null while the item is on the board.
    .addColumn('archived_at', 'text')
    .execute();

  // Board numbers are never reused, even after a delete, so the counter is its own row and not "the highest
  // number in work_items". `check (id = 1)` keeps it to one row.
  await db.schema
    .createTable('board_counter')
    .addColumn('id', 'integer', (column) => column.primaryKey().check(sql`id = 1`))
    .addColumn('last_number', 'integer', (column) => column.notNull())
    .execute();
  await sql`insert into board_counter (id, last_number) values (1, 0)`.execute(db);
}
