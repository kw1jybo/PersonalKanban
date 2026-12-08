import type { WorkItemRepository } from '@personalkanban/core';
import {
  WorkItemNumberSchema,
  WorkItemSchema,
  type WorkItem,
  type WorkItemId,
  type WorkItemNumber,
} from '@personalkanban/shared';
import type { Db } from './database';

/**
 * Work items kept in SQLite. The database must already be migrated, and whoever opened it closes it.
 *
 * Every row is parsed with `WorkItemSchema` on the way out. Kysely's types only describe what the code
 * expects the table to hold; the parse checks what it really holds, so a bad row fails here and not
 * somewhere further on.
 */
export class SqliteWorkItemRepository implements WorkItemRepository {
  constructor(private readonly db: Db) {}

  async list(options: { archived: boolean }): Promise<WorkItem[]> {
    // No `order by`: the interface promises no order, and the service sorts what it gets.
    const rows = await this.db
      .selectFrom('workItems')
      .selectAll()
      .where('archivedAt', options.archived ? 'is not' : 'is', null)
      .execute();
    return rows.map((row) => WorkItemSchema.parse(row));
  }

  async get(id: WorkItemId): Promise<WorkItem | undefined> {
    const row = await this.db
      .selectFrom('workItems')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
    return row === undefined ? undefined : WorkItemSchema.parse(row);
  }

  async getByNumber(boardNumber: WorkItemNumber): Promise<WorkItem | undefined> {
    const row = await this.db
      .selectFrom('workItems')
      .selectAll()
      .where('boardNumber', '=', boardNumber)
      .executeTakeFirst();
    return row === undefined ? undefined : WorkItemSchema.parse(row);
  }

  async save(workItem: WorkItem): Promise<void> {
    await upsert(this.db, workItem);
  }

  async saveMany(workItems: WorkItem[]): Promise<void> {
    // One transaction: if any item is refused, none of them is saved.
    await this.db.transaction().execute(async (transaction) => {
      for (const workItem of workItems) {
        await upsert(transaction, workItem);
      }
    });
  }

  async delete(id: WorkItemId): Promise<boolean> {
    const result = await this.db.deleteFrom('workItems').where('id', '=', id).executeTakeFirst();
    return result.numDeletedRows > 0n;
  }

  async nextBoardNumber(): Promise<WorkItemNumber> {
    // Adds one and reads the answer in one statement, so two callers can never get the same number.
    const row = await this.db
      .updateTable('boardCounter')
      .set((eb) => ({ lastNumber: eb('lastNumber', '+', 1) }))
      .where('id', '=', 1)
      .returning('lastNumber')
      .executeTakeFirstOrThrow();
    return WorkItemNumberSchema.parse(row.lastNumber);
  }
}

/**
 * Inserts the item, or replaces the one with the same id.
 *
 * The conflict is named on `id` on purpose. SQLite's shorter `insert or replace` would also "replace" on a
 * clash of board numbers, by silently deleting the other item.
 */
async function upsert(db: Db, workItem: WorkItem): Promise<void> {
  await db
    .insertInto('workItems')
    .values(workItem)
    .onConflict((conflict) => conflict.column('id').doUpdateSet(workItem))
    .execute();
}
