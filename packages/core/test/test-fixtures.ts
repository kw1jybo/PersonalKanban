import {
  CategoryIdSchema,
  CategorySchema,
  WorkItemIdSchema,
  WorkItemNumberSchema,
  type Board,
  type Category,
  type WorkItem,
  type WorkItemState,
} from '@personalkanban/shared';
import type { CategoryRepository } from '../src/category-repository';
import { createCategoryService, type CategoryService } from '../src/category-service';
import type { Clock, IdGenerator } from '../src/deps';
import { InMemoryCategoryRepository } from '../src/in-memory-category-repository';
import { InMemoryWorkItemRepository } from '../src/in-memory-work-item-repository';
import { createTaskQueue } from '@kw1/tools-ts';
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
    categoryId: null,
    size: null,
    assignedTo: null,
    position: 0,
    createdAt: FIXED_CLOCK_DATE_STRING,
    updatedAt: FIXED_CLOCK_DATE_STRING,
    archivedAt: null,
    ...overrides,
  };
}

export function makeCategory(overrides: Partial<Record<keyof Category, unknown>> = {}): Category {
  return CategorySchema.parse({ id: 'category-1', name: 'Home', colour: 'blue', ...overrides });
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
  categories: CategoryRepository;
  /** On the same queue as `service`, as in the app. Its ids count category-1, category-2... */
  categoryService: CategoryService;
  /** Moves the service's clock, so a test can tell `createdAt` from a later `updatedAt`. */
  setNow: (date: Date) => void;
}

/** A fresh in-memory service. The clock starts at `FIXED_CLOCK_DATE` and ids count id-1, id-2... */
export function makeTestService(): TestService {
  let current = FIXED_CLOCK_DATE();
  const repository = new InMemoryWorkItemRepository();
  const writes = createTaskQueue();
  const categories = new InMemoryCategoryRepository();
  const service = createWorkItemService({
    repository,
    categories,
    now: () => current,
    newId: makeIdGenerator(),
    writes,
  });
  let categoryCount = 0;
  const categoryService = createCategoryService({
    categories,
    workItems: repository,
    newCategoryId: () => {
      categoryCount += 1;
      return CategoryIdSchema.parse(`category-${String(categoryCount)}`);
    },
    writes,
  });
  return {
    repository,
    service,
    categories,
    categoryService,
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
      await service.createWorkItem({
        categoryId: null,
        size: null,
        assignedTo: null,
        title: `Item ${state} ${String(j)}`,
        notes: '',
        state,
      });
    }
  }
}
