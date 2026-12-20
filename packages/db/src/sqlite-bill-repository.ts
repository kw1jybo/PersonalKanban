import type { BillRepository } from '@personalkanban/core';
import { BillSchema, type Bill, type BillId } from '@personalkanban/shared';
import type { BillRow, Db } from './database';

/** The bill as the table keeps it, with `due` as JSON. */
function toRow(bill: Bill): BillRow {
  return { ...bill, due: JSON.stringify(bill.due) };
}

/** Parsed on the way out, like every row: it fails here if the table holds something that is not a bill. */
function fromRow(row: BillRow): Bill {
  return BillSchema.parse({ ...row, due: JSON.parse(row.due) as unknown });
}

/** Bills kept in SQLite. Rows are parsed on the way out, as in `SqliteWorkItemRepository`. */
export class SqliteBillRepository implements BillRepository {
  constructor(private readonly db: Db) {}

  async list(): Promise<Bill[]> {
    const rows = await this.db.selectFrom('bills').selectAll().execute();
    return rows.map(fromRow);
  }

  async get(id: BillId): Promise<Bill | undefined> {
    const row = await this.db
      .selectFrom('bills')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
    return row === undefined ? undefined : fromRow(row);
  }

  async save(bill: Bill): Promise<void> {
    const row = toRow(bill);
    await this.db
      .insertInto('bills')
      .values(row)
      .onConflict((conflict) => conflict.column('id').doUpdateSet(row))
      .execute();
  }

  async delete(id: BillId): Promise<boolean> {
    const result = await this.db.deleteFrom('bills').where('id', '=', id).executeTakeFirst();
    return result.numDeletedRows > 0n;
  }
}
