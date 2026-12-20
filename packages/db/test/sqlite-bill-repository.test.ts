import { describeBillRepository } from '@personalkanban/core/bill-repository-contract';
import { BillSchema } from '@personalkanban/shared';
import { describe, expect, it } from 'vitest';
import { migrateToLatest, openDatabase, SqliteBillRepository } from '../src';

async function openRepository() {
  const db = openDatabase(':memory:');
  await migrateToLatest(db);
  return { db, repository: new SqliteBillRepository(db) };
}

describeBillRepository('SqliteBillRepository', async () => {
  const { db, repository } = await openRepository();
  return { repository, dispose: () => db.destroy() };
});

describe('SqliteBillRepository when the table holds something wrong', () => {
  it('fails on a due that is not one of the shapes, and not somewhere further on', async () => {
    const { db, repository } = await openRepository();
    await repository.save(
      BillSchema.parse({
        id: 'bill-1',
        name: 'Rent',
        amountCents: null,
        notes: '',
        frequency: 'monthly',
        due: { kind: 'day', day: 15 },
        firstMonth: '2026-12',
        lastMonth: null,
      }),
    );
    await db.updateTable('bills').set({ due: '{"kind":"fortnight"}' }).execute();

    const listing = repository.list();

    await expect(listing).rejects.toThrow();
    await db.destroy();
  });
});
