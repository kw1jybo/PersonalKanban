import type { WorkItemService } from '@personalkanban/core';
import type { Context } from './context';

/**
 * tRPC calls the function this returns once per request. The service is created once, when the server
 * starts, and every request's context points at that same instance.
 */
export function makeCreateContext(workItems: WorkItemService): () => Context {
  return () => ({ userId: undefined, workItems });
}
