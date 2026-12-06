import type { Board, MoveWorkItemInput, WorkItem, WorkItemId } from '@personalkanban/shared';

/**
 * Returns `column` without the item that has `id`, with the positions renumbered so no gap is left. Like
 * `insertAt`, it changes nothing it is given.
 */
export function removeFrom(column: readonly WorkItem[], id: WorkItemId): WorkItem[] {
  return column.filter((item) => item.id !== id).map((item, position) => ({ ...item, position }));
}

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

/**
 * Returns the board as it will look after `move`: the item takes `move.state`, and the column it leaves and
 * the one it joins are renumbered. `updatedAt` stays as it was, because only the server stamps time.
 *
 * - A position past the end is clamped to the end.
 * - An id that is not on the board returns the board as it is: the caller's copy is out of date.
 * - The board passed in is not changed.
 */
export function applyMove(board: Board, move: MoveWorkItemInput): Board {
  const item = Object.values(board)
    .flat()
    .find((candidate) => candidate.id === move.id);
  if (item === undefined) {
    return board;
  }

  const next: Board = { ...board };
  // Take it out first. When it stays in its column, `insertAt` then works on what is left of that column.
  next[item.state] = removeFrom(next[item.state], item.id);
  next[move.state] = insertAt(next[move.state], { ...item, state: move.state }, move.position);
  return next;
}
