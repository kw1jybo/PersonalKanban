import { WorkItemSchema, type WorkItem } from '@personalkanban/shared';

/** A valid item. Overrides are plain values, such as `{ id: 'item-2' }`; the parse checks and brands them. */
export function makeWorkItem(overrides: Partial<Record<keyof WorkItem, unknown>> = {}): WorkItem {
  return WorkItemSchema.parse({
    id: 'item-1',
    boardNumber: 1,
    title: 'Write docs',
    notes: '',
    state: 'todo',
    categoryId: null,
    size: null,
    assignedTo: null,
    position: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    archivedAt: null,
    ...overrides,
  });
}
