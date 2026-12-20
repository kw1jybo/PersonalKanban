import type { Kysely } from 'kysely';

// A migration is history: see the note in 001-create-tables.ts.
export async function up(db: Kysely<unknown>): Promise<void> {
  // No check on the frequency or on when it is due: SQLite cannot change one without rebuilding the table,
  // and every row is checked by `BillSchema` as it is read. `due` is JSON, such as {"kind":"day","day":15},
  // because it is one of three shapes.
  await db.schema
    .createTable('bills')
    .addColumn('id', 'text', (column) => column.primaryKey())
    .addColumn('name', 'text', (column) => column.notNull())
    .addColumn('amount_cents', 'integer')
    .addColumn('notes', 'text', (column) => column.notNull())
    .addColumn('frequency', 'text', (column) => column.notNull())
    .addColumn('due', 'text', (column) => column.notNull())
    .addColumn('first_month', 'text', (column) => column.notNull())
    .addColumn('last_month', 'text')
    .execute();

  // One row for each bill and period. A weekly bill's period is a date and any other bill's is a month. No
  // foreign key, as in the other tables: the service removes a bill's payments when it removes the bill.
  await db.schema
    .createTable('payments')
    .addColumn('bill_id', 'text', (column) => column.notNull())
    .addColumn('period', 'text', (column) => column.notNull())
    .addColumn('paid_on', 'text', (column) => column.notNull())
    .addColumn('amount_cents', 'integer')
    .addPrimaryKeyConstraint('payments_primary_key', ['bill_id', 'period'])
    .execute();
}
