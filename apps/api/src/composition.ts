import { randomUUID } from 'node:crypto';
import {
  createAuthService,
  createBillService,
  createCategoryService,
  createTaskQueue,
  createWorkItemService,
  type AuthService,
  type BillService,
  type CategoryService,
  type WorkItemService,
} from '@personalkanban/core';
import {
  migrateToLatest,
  openDatabase,
  SqliteBillRepository,
  SqliteCategoryRepository,
  SqlitePaymentRepository,
  SqliteSessionRepository,
  SqliteUserRepository,
  SqliteWorkItemRepository,
} from '@personalkanban/db';
import {
  BillIdSchema,
  CategoryIdSchema,
  UserIdSchema,
  WorkItemIdSchema,
} from '@personalkanban/shared';
import { createScryptPasswordHasher } from './password-hasher';
import { hashToken, newSessionToken } from './session-tokens';

export interface AppServices {
  workItems: WorkItemService;
  categories: CategoryService;
  bills: BillService;
  auth: AuthService;
  /** Releases what the services hold open. Call it once, when the server stops. */
  close: () => Promise<void>;
}

/** The composition root. Opens the database, brings it up to date and builds the services on top of it. */
export async function createAppServices(databaseFile: string): Promise<AppServices> {
  const db = openDatabase(databaseFile);
  await migrateToLatest(db);

  const now = () => new Date();
  const writes = createTaskQueue();
  const workItemRepository = new SqliteWorkItemRepository(db);
  const categoryRepository = new SqliteCategoryRepository(db);

  return {
    workItems: createWorkItemService({
      repository: workItemRepository,
      categories: categoryRepository,
      now,
      newId: () => WorkItemIdSchema.parse(randomUUID()),
      writes,
    }),
    categories: createCategoryService({
      categories: categoryRepository,
      workItems: workItemRepository,
      newCategoryId: () => CategoryIdSchema.parse(randomUUID()),
      writes,
    }),
    bills: createBillService({
      bills: new SqliteBillRepository(db),
      payments: new SqlitePaymentRepository(db),
      newBillId: () => BillIdSchema.parse(randomUUID()),
      writes,
    }),
    auth: createAuthService({
      users: new SqliteUserRepository(db),
      sessions: new SqliteSessionRepository(db),
      passwordHasher: createScryptPasswordHasher(),
      now,
      newUserId: () => UserIdSchema.parse(randomUUID()),
      newSessionToken,
      hashToken,
    }),
    close: () => db.destroy(),
  };
}
