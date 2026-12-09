import { matchesSearch } from '@personalkanban/core';
import { CategoryIdSchema, type Board, type WorkItemSearch } from '@personalkanban/shared';

/** What the search boxes hold. */
export interface SearchValues {
  text: string;
  /** A category id, or `''` for any. */
  categoryId: string;
  includeArchived: boolean;
}

export const NO_SEARCH: SearchValues = { text: '', categoryId: '', includeArchived: false };

/** What items have to match. */
export type ItemFilter = Pick<WorkItemSearch, 'text' | 'categoryId'>;

/** The filter the search boxes ask for, or `undefined` when they ask for everything. */
export function toItemFilter({ text, categoryId }: SearchValues): ItemFilter | undefined {
  if (categoryId === '') {
    return text.trim() === '' ? undefined : { text };
  }
  return { text, categoryId: CategoryIdSchema.parse(categoryId) };
}

/** The board with only the matching items in each column. */
export function filterBoard(board: Board, filter: ItemFilter): Board {
  const matching = (state: keyof Board) =>
    board[state].filter((item) => matchesSearch(item, filter));

  return {
    backlog: matching('backlog'),
    todo: matching('todo'),
    in_progress: matching('in_progress'),
    blocked: matching('blocked'),
    done: matching('done'),
  };
}
