import { randomUUID } from 'node:crypto';
import {
  createAuthService,
  createWorkItemService,
  type AuthService,
  type WorkItemService,
} from '@personalkanban/core';
import {
  migrateToLatest,
  openDatabase,
  SqliteSessionRepository,
  SqliteUserRepository,
  SqliteWorkItemRepository,
} from '@personalkanban/db';
import { UserIdSchema, WorkItemIdSchema } from '@personalkanban/shared';
import { createScryptPasswordHasher } from './password-hasher';
import { hashToken, newSessionToken } from './session-tokens';

export interface AppServices {
  workItems: WorkItemService;
  auth: AuthService;
  /** Releases what the services hold open. Call it once, when the server stops. */
  close: () => Promise<void>;
}

/** The composition root. Opens the database, brings it up to date and builds the services on top of it. */
export async function createAppServices(databaseFile: string): Promise<AppServices> {
  const db = openDatabase(databaseFile);
  await migrateToLatest(db);

  const now = () => new Date();

  return {
    workItems: createWorkItemService({
      repository: new SqliteWorkItemRepository(db),
      now,
      newId: () => WorkItemIdSchema.parse(randomUUID()),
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
