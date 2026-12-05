import {
  WorkItemIdSchema,
  WorkItemNumberSchema,
  type Board,
  type WorkItem,
  type WorkItemState,
} from '@personalkanban/shared';
import type { Clock, IdGenerator } from '../src/deps';
import { InMemoryWorkItemRepository } from '../src/in-memory-work-item-repository';
import type { WorkItemRepository } from '../src/work-item-repository';
import { createWorkItemService, type WorkItemService } from '../src/work-item-service';

export const FIXED_CLOCK_DATE = () => new Date('2026-01-02T03:04:05.000Z');
export const FIXED_CLOCK_DATE_STRING = FIXED_CLOCK_DATE().toISOString();

export const FIXED_CLOCK_DATE_ARCHIVED = () => new Date('2026-02-02T03:04:05.000Z');
export const FIXED_CLOCK_DATE_STRING_ARCHIVED = FIXED_CLOCK_DATE_ARCHIVED().toISOString();

export const FIXED_CLOCK_DATE_RESTORED = () => new Date('2026-03-02T03:04:05.000Z');
export const FIXED_CLOCK_DATE_STRING_RESTORED = FIXED_CLOCK_DATE_RESTORED().toISOString();

type WorkItemOverrides = Omit<Partial<WorkItem>, 'id'> & { id?: string };

export function makeWorkItem({ id = 'item-1', ...overrides }: WorkItemOverrides = {}): WorkItem {
  return {
    id: WorkItemIdSchema.parse(id),
    boardNumber: WorkItemNumberSchema.parse(1),
    title: 'A title',
    notes: '',
    state: 'backlog',
    position: 0,
    createdAt: FIXED_CLOCK_DATE_STRING,
    updatedAt: FIXED_CLOCK_DATE_STRING,
    archivedAt: null,
    ...overrides,
  };
}

export function makeIdGenerator(): IdGenerator {
  let ct = 0;
  return () => {
    ct += 1;
    return WorkItemIdSchema.parse(`id-${String(ct)}`);
  };
}

export function makeFixedClock(): Clock {
  return FIXED_CLOCK_DATE;
}

export interface TestService {
  repository: WorkItemRepository;
  service: WorkItemService;
  /** Moves the service's clock, so a test can tell `createdAt` from a later `updatedAt`. */
  setNow: (date: Date) => void;
}

/** A fresh in-memory service. The clock starts at `FIXED_CLOCK_DATE` and ids count id-1, id-2... */
export function makeTestService(): TestService {
  let current = FIXED_CLOCK_DATE();
  const repository = new InMemoryWorkItemRepository();
  const service = createWorkItemService({
    repository,
    now: () => current,
    newId: makeIdGenerator(),
  });
  return {
    repository,
    service,
    setNow: (date) => {
      current = date;
    },
  };
}

export function itemAt(items: readonly WorkItem[], index: number): WorkItem {
  const found = items[index];
  if (found === undefined) {
    throw new Error(`No item at index ${String(index)}`);
  }
  return found;
}

export function withoutColumns(board: Board, excludedStates: readonly WorkItemState[]): Board {
  const copy = { ...board };
  for (const state of excludedStates) {
    copy[state] = [];
  }
  return copy;
}

export async function fillBoardWithItems(service: WorkItemService): Promise<void> {
  let j = 0;
  // skip blocked state for a 0 item column.
  for (const state of ['backlog', 'todo', 'in_progress', 'done'] as const) {
    for (let i = 0; i < 3; i++, j++) {
      await service.createWorkItem({ title: `Item ${state} ${String(j)}`, notes: '', state });
    }
  }
}
