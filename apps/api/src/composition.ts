import { randomUUID } from 'node:crypto';
import {
  createWorkItemService,
  InMemoryWorkItemRepository,
  type WorkItemService,
} from '@personalkanban/core';
import { WorkItemIdSchema } from '@personalkanban/shared';

export function createWorkItemServiceForApp(): WorkItemService {
  const repository = new InMemoryWorkItemRepository();
  const now = () => new Date();
  const newId = () => WorkItemIdSchema.parse(randomUUID());
  return createWorkItemService({ repository, now, newId });
}
