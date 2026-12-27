import {
  formatItemNumber,
  type Board,
  type CategoryId,
  type CreateWorkItemInput,
  type MoveWorkItemInput,
  type UpdateWorkItemInput,
  type WorkItem,
  type WorkItemId,
  type WorkItemIdInput,
  type WorkItemReference,
  type WorkItemSearch,
  type WorkItemState,
  WorkItemStateSchema,
} from '@personalkanban/shared';
import type { WorkItemDeps } from './deps';
import { ConflictError, NotFoundError, ValidationError } from '@kw1/tools-ts';
import { applyMove, removeFrom } from './reorder';
import { matchesSearch } from './search';

/** The items of one column, in board order. */
function columnOf(items: readonly WorkItem[], state: WorkItemState): WorkItem[] {
  return items.filter((item) => item.state === state).sort((a, b) => a.position - b.position);
}

/** The position just past the last item of a column; 0 for an empty one. */
function endOf(column: readonly WorkItem[]): number {
  return column.reduce((highest, item) => Math.max(highest, item.position), -1) + 1;
}

/** Most recently archived first. Items archived at the same instant: higher board number first. */
function byLatestArchived(a: WorkItem, b: WorkItem): number {
  // `archivedAt` is typed `string | null`, but only archived items are sorted with this.
  // ISO timestamps sort correctly as text.
  return (b.archivedAt ?? '').localeCompare(a.archivedAt ?? '') || b.boardNumber - a.boardNumber;
}

export function createWorkItemService(deps: WorkItemDeps) {
  /**
   * Makes an operation wait for the writes before it. Every write reads, decides, then saves, and another
   * write slipping in between would act on the same old data: two new items would get the same position.
   * It covers every service given the same queue, not a second process using the same database.
   */
  function oneAtATime<Input, Result>(operation: (input: Input) => Promise<Result>) {
    return (input: Input) => deps.writes(() => operation(input));
  }

  /**
   * A bad request and not "not found", so that a caller changing an item cannot take it to mean that the
   * item is missing.
   */
  async function refuseUnknownCategory(id: CategoryId | null): Promise<void> {
    if (id !== null && (await deps.categories.get(id)) === undefined) {
      throw new ValidationError(`Category ${id} does not exist`);
    }
  }

  /** The stored item with this id, archived or not. */
  async function findExisting(id: WorkItemId): Promise<WorkItem> {
    const existing = await deps.repository.get(id);
    if (existing === undefined) {
      throw new NotFoundError('Work item', id);
    }
    return existing;
  }

  /** The item with this id, for operations that archived items refuse. */
  async function findActive(id: WorkItemId): Promise<WorkItem> {
    const existing = await findExisting(id);
    if (existing.archivedAt !== null) {
      throw new ConflictError(`Work item ${id} is archived`);
    }
    return existing;
  }

  /**
   * The id of the item a reference points at. A board number never changes and is never reused, so the answer
   * is still right when the caller acts on it a moment later. An id is passed on as it is: whatever uses it
   * finds out whether it exists.
   */
  async function resolveId(reference: WorkItemReference): Promise<WorkItemId> {
    if ('id' in reference) {
      return reference.id;
    }
    const item = await deps.repository.getByNumber(reference.boardNumber);
    if (item === undefined) {
      throw new NotFoundError('Work item', formatItemNumber(reference.boardNumber));
    }
    return item.id;
  }

  async function getBoard(): Promise<Board> {
    const items = await deps.repository.list({ archived: false });

    return {
      backlog: columnOf(items, 'backlog'),
      todo: columnOf(items, 'todo'),
      in_progress: columnOf(items, 'in_progress'),
      blocked: columnOf(items, 'blocked'),
      done: columnOf(items, 'done'),
    };
  }

  async function listArchived(): Promise<WorkItem[]> {
    const items = await deps.repository.list({ archived: true });
    return items.toSorted(byLatestArchived);
  }

  /** The matching items: those on the board, column by column, then any archived ones, latest first. */
  async function searchWorkItems(search: WorkItemSearch): Promise<WorkItem[]> {
    const board = await getBoard();
    const onBoard = WorkItemStateSchema.options.flatMap((state) => board[state]);
    const archived = search.includeArchived ? await listArchived() : [];
    return [...onBoard, ...archived].filter((item) => matchesSearch(item, search));
  }

  async function createWorkItem(input: CreateWorkItemInput): Promise<WorkItem> {
    // Before a board number is used up.
    await refuseUnknownCategory(input.categoryId);
    const active = await deps.repository.list({ archived: false });
    const position = endOf(columnOf(active, input.state));
    const now = deps.now().toISOString();

    const workItem: WorkItem = {
      id: deps.newId(),
      boardNumber: await deps.repository.nextBoardNumber(),
      title: input.title,
      notes: input.notes,
      state: input.state,
      categoryId: input.categoryId,
      size: input.size,
      assignedTo: input.assignedTo,
      position,
      createdAt: now,
      updatedAt: now,
      archivedAt: null,
    };

    await deps.repository.save(workItem);
    return workItem;
  }

  async function updateWorkItem(input: UpdateWorkItemInput): Promise<WorkItem> {
    const existing = await findActive(input.id);

    // `??` (not `||`) so that notes sent as '' clear the notes instead of being ignored.
    const title = input.title ?? existing.title;
    const notes = input.notes ?? existing.notes;
    // Not `??` here: `null` takes the category, size or assignee away, and only "not sent" keeps it.
    const categoryId = input.categoryId === undefined ? existing.categoryId : input.categoryId;
    const size = input.size === undefined ? existing.size : input.size;
    const assignedTo = input.assignedTo === undefined ? existing.assignedTo : input.assignedTo;
    // Nothing sent, or nothing different: no write, so `updatedAt` only moves on a real edit.
    const sameCategory = categoryId === existing.categoryId;
    const sameSize = size === existing.size;
    const sameAssignee = assignedTo === existing.assignedTo;
    if (
      title === existing.title &&
      notes === existing.notes &&
      sameCategory &&
      sameSize &&
      sameAssignee
    ) {
      return existing;
    }
    if (!sameCategory) {
      await refuseUnknownCategory(categoryId);
    }

    const updated: WorkItem = {
      ...existing,
      title,
      notes,
      categoryId,
      size,
      assignedTo,
      updatedAt: deps.now().toISOString(),
    };

    await deps.repository.save(updated);
    return updated;
  }

  async function moveWorkItem(input: MoveWorkItemInput): Promise<WorkItem> {
    const existing = await findActive(input.id);

    // The same function the web app uses to show a drop before the server has answered.
    const before = await getBoard();
    const after = applyMove(before, input);
    // Where it really landed: `input.position` may have been past the end.
    const newIndex = after[input.state].findIndex((item) => item.id === existing.id);

    const sameColumn = input.state === existing.state;
    if (
      sameColumn &&
      newIndex === before[existing.state].findIndex((item) => item.id === existing.id)
    ) {
      return existing;
    }

    // `applyMove` leaves `updatedAt` alone, so only the moved item is stamped.
    const moved: WorkItem = {
      ...existing,
      state: input.state,
      position: newIndex,
      updatedAt: deps.now().toISOString(),
    };
    const target = after[input.state].map((item) => (item.id === existing.id ? moved : item));
    // Leaving a column closes the gap. Within one column, `target` is the whole column.
    const source = sameColumn ? [] : after[existing.state];

    await deps.repository.saveMany([...target, ...source]);
    return moved;
  }

  async function archiveWorkItem(input: WorkItemIdInput): Promise<WorkItem> {
    const existing = await findExisting(input.id);
    // Already archived: no write, so the first `archivedAt` is kept.
    if (existing.archivedAt !== null) {
      return existing;
    }

    const now = deps.now().toISOString();
    const archived: WorkItem = { ...existing, archivedAt: now, updatedAt: now };

    // The items left behind close the gap. Only the archived item counts as edited.
    const active = await deps.repository.list({ archived: false });
    const remaining = removeFrom(columnOf(active, existing.state), existing.id);

    await deps.repository.saveMany([archived, ...remaining]);
    return archived;
  }

  async function restoreWorkItem(input: WorkItemIdInput): Promise<WorkItem> {
    const existing = await findExisting(input.id);
    // Already on the board: nothing to restore, so no write.
    if (existing.archivedAt === null) {
      return existing;
    }

    // Its old position means nothing now, so it joins the end of the column for its state.
    const active = await deps.repository.list({ archived: false });
    const restored: WorkItem = {
      ...existing,
      archivedAt: null,
      position: endOf(columnOf(active, existing.state)),
      updatedAt: deps.now().toISOString(),
    };

    await deps.repository.save(restored);
    return restored;
  }

  /** Removes an archived item for good, and returns it as it was. */
  async function deleteWorkItem(input: WorkItemIdInput): Promise<WorkItem> {
    const existing = await findExisting(input.id);
    // Archive first. `core` enforces this, so it does not depend on the screen.
    if (existing.archivedAt === null) {
      throw new ConflictError(`Work item ${input.id} is not archived`);
    }

    // No column to renumber: an archived item is not on the board.
    await deps.repository.delete(existing.id);
    return existing;
  }

  // Reads need no turn: each is one query, and a save of several items lands all at once.
  return {
    resolveId,
    getBoard,
    listArchived,
    searchWorkItems,
    createWorkItem: oneAtATime(createWorkItem),
    updateWorkItem: oneAtATime(updateWorkItem),
    moveWorkItem: oneAtATime(moveWorkItem),
    archiveWorkItem: oneAtATime(archiveWorkItem),
    restoreWorkItem: oneAtATime(restoreWorkItem),
    deleteWorkItem: oneAtATime(deleteWorkItem),
  };
}

export type WorkItemService = ReturnType<typeof createWorkItemService>;
