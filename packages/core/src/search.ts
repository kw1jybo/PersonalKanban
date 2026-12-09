import { formatItemNumber, type WorkItem, type WorkItemSearch } from '@personalkanban/shared';

/**
 * Whether an item is one the search is for. The web app narrows the board with this as you type, and the
 * server answers a search with it, so the two cannot disagree.
 *
 * The name has to match whole: `PK-1` finds PK-1 and not PK-12, and typing `k` does not find every item.
 */
export function matchesSearch(
  item: WorkItem,
  search: Pick<WorkItemSearch, 'text' | 'categoryId'>,
): boolean {
  if (search.categoryId !== undefined && item.categoryId !== search.categoryId) {
    return false;
  }
  const text = search.text.trim().toLowerCase();
  return (
    item.title.toLowerCase().includes(text) ||
    item.notes.toLowerCase().includes(text) ||
    formatItemNumber(item.boardNumber).toLowerCase() === text
  );
}
