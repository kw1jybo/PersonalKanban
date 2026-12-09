import { describeCategoryRepository } from '@personalkanban/core/category-repository-contract';
import { CategorySchema } from '@personalkanban/shared';
import { describe, expect, it } from 'vitest';
import { migrateToLatest, openDatabase, SqliteCategoryRepository } from '../src';

async function openRepository() {
  const db = openDatabase(':memory:');
  await migrateToLatest(db);
  return { db, repository: new SqliteCategoryRepository(db) };
}

describeCategoryRepository('SqliteCategoryRepository', async () => {
  const { db, repository } = await openRepository();
  return { repository, dispose: () => db.destroy() };
});

describe('SqliteCategoryRepository when the database objects', () => {
  it('refuses two categories whose names differ only in capitals', async () => {
    const { db, repository } = await openRepository();
    await repository.save(CategorySchema.parse({ id: 'category-1', name: 'Home', colour: 'blue' }));

    const saving = repository.save(
      CategorySchema.parse({ id: 'category-2', name: 'HOME', colour: 'red' }),
    );

    await expect(saving).rejects.toThrow(/UNIQUE constraint failed/);
    await db.destroy();
  });
});
