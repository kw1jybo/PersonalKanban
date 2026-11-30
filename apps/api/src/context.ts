import type { UserId } from '@personalkanban/shared';
import type { WorkItemService } from '@personalkanban/core';

export interface Context {
  /** Populated by the auth layer in milestone 4; always undefined until then. */
  userId: UserId | undefined;
  workItems: WorkItemService;
}
