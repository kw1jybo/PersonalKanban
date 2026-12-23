import type { WorkItem } from '@personalkanban/shared';

/**
 * The names already given to items, to offer when typing a new one so that spelling stays the same from card
 * to card. Each name once, whatever the capitals (the first spelling seen is kept), in alphabetical order.
 */
export function assigneeNames(items: readonly WorkItem[]): string[] {
  const seen = new Map<string, string>();
  for (const { assignedTo } of items) {
    if (assignedTo !== null && !seen.has(assignedTo.toLowerCase())) {
      seen.set(assignedTo.toLowerCase(), assignedTo);
    }
  }
  return [...seen.values()].toSorted((a, b) => a.localeCompare(b));
}
