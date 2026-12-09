import type { CategoryRepository } from '@personalkanban/core';
import { CategorySchema, type Category, type CategoryId } from '@personalkanban/shared';
import type { Db } from './database';

/** Categories kept in SQLite. Rows are parsed on the way out, as in `SqliteWorkItemRepository`. */
export class SqliteCategoryRepository implements CategoryRepository {
  constructor(private readonly db: Db) {}

  async list(): Promise<Category[]> {
    const rows = await this.db.selectFrom('categories').selectAll().execute();
    return rows.map((row) => CategorySchema.parse(row));
  }

  async get(id: CategoryId): Promise<Category | undefined> {
    const row = await this.db
      .selectFrom('categories')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
    return row === undefined ? undefined : CategorySchema.parse(row);
  }

  async save(category: Category): Promise<void> {
    await this.db
      .insertInto('categories')
      .values(category)
      .onConflict((conflict) => conflict.column('id').doUpdateSet(category))
      .execute();
  }

  async delete(id: CategoryId): Promise<boolean> {
    const result = await this.db.deleteFrom('categories').where('id', '=', id).executeTakeFirst();
    return result.numDeletedRows > 0n;
  }
}
