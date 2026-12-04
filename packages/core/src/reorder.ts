import type { WorkItem } from '@personalkanban/shared';

/**
 * Returns `column` with `item` placed at `index`, and every `position` set to its index in the result.
 *
 * - If `item` is already in `column` it is taken out first, so it moves rather than duplicates.
 * - An `index` past the end is clamped to the end.
 * - The arrays and items passed in are not changed. The result holds copies with the new positions.
 *
 * Pure on purpose: no repository and no clock, so `moveWorkItem` decides what to save and when.
 */
export function insertAt(column: readonly WorkItem[], item: WorkItem, index: number): WorkItem[] {
  const others = column.filter((existing) => existing.id !== item.id);
  const clamped = Math.min(Math.max(index, 0), others.length);
  return others.toSpliced(clamped, 0, item).map((entry, position) => ({ ...entry, position }));
}
