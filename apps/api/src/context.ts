import type { CategoryService, WorkItemService } from '@personalkanban/core';
import type { AuthContext } from '@kw1/tools-ts/server';

/** What a request's procedures can reach: who is signed in, and the services. */
export interface Context extends AuthContext {
  workItems: WorkItemService;
  categories: CategoryService;
}
