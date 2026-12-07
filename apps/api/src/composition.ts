import { randomUUID } from 'node:crypto';
import { createWorkItemService, type WorkItemService } from '@personalkanban/core';
import { migrateToLatest, openDatabase, SqliteWorkItemRepository } from '@personalkanban/db';
import { WorkItemIdSchema } from '@personalkanban/shared';

export interface AppServices {
  workItems: WorkItemService;
  /** Releases what the services hold open. Call it once, when the server stops. */
  close: () => Promise<void>;
}

/** The composition root. Opens the database, brings it up to date and builds the services on top of it. */
export async function createAppServices(databaseFile: string): Promise<AppServices> {
  const db = openDatabase(databaseFile);
  await migrateToLatest(db);

  const repository = new SqliteWorkItemRepository(db);
  const now = () => new Date();
  const newId = () => WorkItemIdSchema.parse(randomUUID());

  return {
    workItems: createWorkItemService({ repository, now, newId }),
    close: () => db.destroy(),
  };
}
