import { Migrator } from 'kysely/migration';
import type { Db } from './database';
import * as createTables from './migrations/001-create-tables';
import * as createAuthTables from './migrations/002-create-auth-tables';
import * as createCategories from './migrations/003-create-categories';
import * as addItemCategory from './migrations/004-add-item-category';
import * as addItemSize from './migrations/005-add-item-size';
import * as createBills from './migrations/006-create-bills';
import * as addItemAssignedTo from './migrations/007-add-item-assigned-to';
import * as dropBills from './migrations/008-drop-bills';

// Run in name order, which is why each name starts with a number. Add a migration by adding a file and a line.
const MIGRATIONS = {
  '001-create-tables': createTables,
  '002-create-auth-tables': createAuthTables,
  '003-create-categories': createCategories,
  '004-add-item-category': addItemCategory,
  '005-add-item-size': addItemSize,
  '006-create-bills': createBills,
  '007-add-item-assigned-to': addItemAssignedTo,
  '008-drop-bills': dropBills,
};

/**
 * Brings the database up to date: runs every migration it has not had yet, and nothing else. Safe to call
 * every time the app starts; on an up-to-date database it does nothing.
 */
export async function migrateToLatest(db: Db): Promise<void> {
  const migrator = new Migrator({
    db,
    provider: { getMigrations: () => Promise.resolve(MIGRATIONS) },
  });

  const { error } = await migrator.migrateToLatest();
  if (error !== undefined) {
    // Kysely types the error as `unknown`; keep a real Error when it is one.
    throw error instanceof Error ? error : new Error('Migration failed', { cause: error });
  }
}
