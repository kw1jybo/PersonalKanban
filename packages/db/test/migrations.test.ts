import {
  PaymentSchema,
  WorkItemSchema,
  WorkItemSizeSchema,
  WorkItemStateSchema,
  type WorkItem,
} from '@personalkanban/shared';
import { sql } from 'kysely';
import { Migrator } from 'kysely/migration';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openDatabase, type Db } from '../src/database';
import { migrateToLatest } from '../src/migrate';
import * as createTables from '../src/migrations/001-create-tables';
import * as createAuthTables from '../src/migrations/002-create-auth-tables';
import * as createCategories from '../src/migrations/003-create-categories';
import * as addItemCategory from '../src/migrations/004-add-item-category';
import * as addItemSize from '../src/migrations/005-add-item-size';
import * as createBills from '../src/migrations/006-create-bills';
import * as th from './test-fixtures';

describe('migrateToLatest', () => {
  let db: Db;

  // An empty database that has not been migrated yet. It is gone when the connection closes.
  beforeEach(() => {
    db = openDatabase(':memory:');
  });

  afterEach(async () => {
    await db.destroy();
  });

  it('creates the tables and their columns', async () => {
    await migrateToLatest(db);

    const tables = await db.introspection.getTables();

    // The names as they are in the database: snake_case.
    const found = tables.map((table) => ({
      name: table.name,
      columns: table.columns.map((column) => column.name),
    }));
    expect(found).toStrictEqual([
      {
        name: 'bills',
        columns: [
          'id',
          'name',
          'amount_cents',
          'notes',
          'frequency',
          'due',
          'first_month',
          'last_month',
        ],
      },
      { name: 'board_counter', columns: ['id', 'last_number'] },
      { name: 'categories', columns: ['id', 'name', 'colour'] },
      { name: 'payments', columns: ['bill_id', 'period', 'paid_on', 'amount_cents'] },
      { name: 'sessions', columns: ['token_hash', 'user_id', 'expires_at'] },
      { name: 'users', columns: ['id', 'username', 'password_hash'] },
      {
        name: 'work_items',
        columns: [
          'id',
          'board_number',
          'title',
          'notes',
          'state',
          'position',
          'created_at',
          'updated_at',
          'archived_at',
          'category_id',
          'size',
          'assigned_to',
        ],
      },
    ]);
  });

  // What happens to a board that is already in use when the app is updated.
  it('keeps the items stored before there were categories, without one', async () => {
    const before = new Migrator({
      db,
      provider: {
        getMigrations: () =>
          Promise.resolve({
            '001-create-tables': createTables,
            '002-create-auth-tables': createAuthTables,
          }),
      },
    });
    await before.migrateToLatest();
    await sql`insert into work_items values
      ('item-1', 1, 'Write docs', '', 'todo', 0,
       '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', null)`.execute(db);

    await migrateToLatest(db);

    const rows = await db.selectFrom('workItems').selectAll().execute();
    expect(rows).toStrictEqual([th.makeWorkItem()]);
  });

  it('keeps the items stored before there were sizes, without one', async () => {
    const before = new Migrator({
      db,
      provider: {
        getMigrations: () =>
          Promise.resolve({
            '001-create-tables': createTables,
            '002-create-auth-tables': createAuthTables,
            '003-create-categories': createCategories,
            '004-add-item-category': addItemCategory,
          }),
      },
    });
    await before.migrateToLatest();
    await sql`insert into work_items values
      ('item-1', 1, 'Write docs', '', 'todo', 0,
       '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', null, 'category-1')`.execute(db);

    await migrateToLatest(db);

    const rows = await db.selectFrom('workItems').selectAll().execute();
    expect(rows).toStrictEqual([th.makeWorkItem({ categoryId: 'category-1' })]);
  });

  it('keeps the items stored before there were bills, and starts with no bills', async () => {
    const before = new Migrator({
      db,
      provider: {
        getMigrations: () =>
          Promise.resolve({
            '001-create-tables': createTables,
            '002-create-auth-tables': createAuthTables,
            '003-create-categories': createCategories,
            '004-add-item-category': addItemCategory,
            '005-add-item-size': addItemSize,
          }),
      },
    });
    await before.migrateToLatest();
    await sql`insert into work_items values
      ('item-1', 1, 'Write docs', '', 'todo', 0,
       '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', null, null, 'small')`.execute(db);

    await migrateToLatest(db);

    const items = await db.selectFrom('workItems').selectAll().execute();
    const bills = await db.selectFrom('bills').selectAll().execute();
    const payments = await db.selectFrom('payments').selectAll().execute();
    expect(items).toStrictEqual([th.makeWorkItem({ size: 'small' })]);
    expect([bills, payments]).toStrictEqual([[], []]);
  });

  it('keeps the items stored before there were assignees, unassigned', async () => {
    const before = new Migrator({
      db,
      provider: {
        getMigrations: () =>
          Promise.resolve({
            '001-create-tables': createTables,
            '002-create-auth-tables': createAuthTables,
            '003-create-categories': createCategories,
            '004-add-item-category': addItemCategory,
            '005-add-item-size': addItemSize,
            '006-create-bills': createBills,
          }),
      },
    });
    await before.migrateToLatest();
    await sql`insert into work_items values
      ('item-1', 1, 'Write docs', '', 'todo', 0,
       '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', null, null, 'small')`.execute(db);

    await migrateToLatest(db);

    const items = await db.selectFrom('workItems').selectAll().execute();
    expect(items).toStrictEqual([th.makeWorkItem({ size: 'small', assignedTo: null })]);
  });

  it('lets an item be stored with someone it is assigned to', async () => {
    await migrateToLatest(db);
    const item: WorkItem = { ...th.makeWorkItem(), assignedTo: 'Sam Rivera' };

    await db.insertInto('workItems').values(item).execute();

    const items = await db.selectFrom('workItems').selectAll().execute();
    expect(items).toStrictEqual([item]);
  });

  it('refuses a second payment for the same bill and period', async () => {
    await migrateToLatest(db);
    const payment = PaymentSchema.parse({
      billId: 'bill-1',
      period: '2026-12',
      paidOn: '2026-12-10',
      amountCents: null,
    });
    await db.insertInto('payments').values(payment).execute();

    const inserting = db.insertInto('payments').values(payment).execute();

    await expect(inserting).rejects.toThrow(/UNIQUE constraint failed/);
  });

  it.each(WorkItemSizeSchema.options)('lets an item be stored as %s', async (size) => {
    await migrateToLatest(db);
    const item: WorkItem = { ...th.makeWorkItem(), size };

    await db.insertInto('workItems').values(item).execute();

    const items = await db.selectFrom('workItems').selectAll().execute();
    expect(items).toStrictEqual([item]);
  });

  it('starts the board counter at 0, in one row', async () => {
    await migrateToLatest(db);

    const rows = await db.selectFrom('boardCounter').selectAll().execute();

    expect(rows).toStrictEqual([{ id: 1, lastNumber: 0 }]);
  });

  it('changes nothing when it is run again', async () => {
    await migrateToLatest(db);
    const item = th.makeWorkItem();
    await db.insertInto('workItems').values(item).execute();
    await db.updateTable('boardCounter').set({ lastNumber: 7 }).execute();

    await migrateToLatest(db);

    const items = await db.selectFrom('workItems').selectAll().execute();
    const counter = await db.selectFrom('boardCounter').selectAll().execute();
    expect(items).toStrictEqual([item]);
    expect(counter).toStrictEqual([{ id: 1, lastNumber: 7 }]);
  });

  it('rejects when a migration fails', async () => {
    // A table is already in the way of the first migration.
    await sql`create table work_items (id text)`.execute(db);

    const migrating = migrateToLatest(db);

    await expect(migrating).rejects.toThrow(/already exists/);
  });

  // The migration keeps its own copy of the list of states. This fails if `shared` gains one that no
  // migration has told the database about.
  it.each(WorkItemStateSchema.options)('lets an item be stored as %s', async (state) => {
    await migrateToLatest(db);
    const item: WorkItem = { ...th.makeWorkItem(), state };

    await db.insertInto('workItems').values(item).execute();

    const items = await db.selectFrom('workItems').selectAll().execute();
    expect(items).toStrictEqual([item]);
  });

  it('refuses a state that is not one of them', async () => {
    await migrateToLatest(db);
    const item = { ...th.makeWorkItem(), state: 'nope' as never };

    const inserting = db.insertInto('workItems').values(item).execute();

    await expect(inserting).rejects.toThrow(/CHECK constraint failed/);
  });

  it('refuses two items with the same board number', async () => {
    await migrateToLatest(db);
    const first = th.makeWorkItem();
    await db.insertInto('workItems').values(first).execute();
    const second: WorkItem = { ...first, id: WorkItemSchema.shape.id.parse('item-2') };

    const inserting = db.insertInto('workItems').values(second).execute();

    await expect(inserting).rejects.toThrow(/UNIQUE constraint failed/);
  });

  it('refuses a second board counter', async () => {
    await migrateToLatest(db);

    const inserting = db.insertInto('boardCounter').values({ id: 2, lastNumber: 0 }).execute();

    await expect(inserting).rejects.toThrow(/CHECK constraint failed/);
  });
});
