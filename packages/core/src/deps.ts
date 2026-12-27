import type { Clock } from '@kw1/tools-ts';
import type { CategoryId, WorkItemId } from '@personalkanban/shared';
import type { CategoryRepository } from './category-repository';
import type { TaskQueue } from '@kw1/tools-ts';
import type { WorkItemRepository } from './work-item-repository';

export type { Clock } from '@kw1/tools-ts';
export type IdGenerator = () => WorkItemId;

export interface WorkItemDeps {
  repository: WorkItemRepository;
  /** Read only: to check that an item's category exists. */
  categories: Pick<CategoryRepository, 'get'>;
  now: Clock;
  newId: IdGenerator;
  /** One queue for every service that writes to the board, so that their writes take turns. */
  writes: TaskQueue;
}

export interface CategoryDeps {
  categories: CategoryRepository;
  /** To take a deleted category off its items. */
  workItems: Pick<WorkItemRepository, 'list' | 'saveMany'>;
  newCategoryId: () => CategoryId;
  /** The same queue the work item service has. */
  writes: TaskQueue;
}
