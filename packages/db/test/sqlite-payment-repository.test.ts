import { describePaymentRepository } from '@personalkanban/core/payment-repository-contract';
import { migrateToLatest, openDatabase, SqlitePaymentRepository } from '../src';

describePaymentRepository('SqlitePaymentRepository', async () => {
  const db = openDatabase(':memory:');
  await migrateToLatest(db);
  return { repository: new SqlitePaymentRepository(db), dispose: () => db.destroy() };
});
