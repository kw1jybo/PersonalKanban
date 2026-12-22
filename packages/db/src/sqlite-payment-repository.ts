import type { PaymentRepository } from '@personalkanban/core';
import { PaymentSchema, type BillId, type BillPeriod, type Payment } from '@personalkanban/shared';
import type { Db } from './database';

/** Payments kept in SQLite, one row for each bill and period. Rows are parsed on the way out. */
export class SqlitePaymentRepository implements PaymentRepository {
  constructor(private readonly db: Db) {}

  async list(): Promise<Payment[]> {
    const rows = await this.db.selectFrom('payments').selectAll().execute();
    return rows.map((row) => PaymentSchema.parse(row));
  }

  async get(billId: BillId, period: BillPeriod): Promise<Payment | undefined> {
    const row = await this.db
      .selectFrom('payments')
      .selectAll()
      .where('billId', '=', billId)
      .where('period', '=', period)
      .executeTakeFirst();
    return row === undefined ? undefined : PaymentSchema.parse(row);
  }

  async save(payment: Payment): Promise<void> {
    await this.db
      .insertInto('payments')
      .values(payment)
      .onConflict((conflict) => conflict.columns(['billId', 'period']).doUpdateSet(payment))
      .execute();
  }

  async delete(billId: BillId, period: BillPeriod): Promise<boolean> {
    const result = await this.db
      .deleteFrom('payments')
      .where('billId', '=', billId)
      .where('period', '=', period)
      .executeTakeFirst();
    return result.numDeletedRows > 0n;
  }

  async deleteForBill(billId: BillId): Promise<void> {
    await this.db.deleteFrom('payments').where('billId', '=', billId).execute();
  }
}
