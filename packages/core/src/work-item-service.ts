import type {
  Board,
  CreateWorkItemInput,
  MoveWorkItemInput,
  UpdateWorkItemInput,
  WorkItem,
  WorkItemState,
} from '@personalkanban/shared';
import type { WorkItemDeps } from './deps';
import { NotFoundError } from './errors';
import { insertAt } from './reorder';

/** The items of one column, in board order. */
function columnOf(items: readonly WorkItem[], state: WorkItemState): WorkItem[] {
  return items.filter((item) => item.state === state).sort((a, b) => a.position - b.position);
}

export function createWorkItemService(deps: WorkItemDeps) {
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

  async function createWorkItem(input: CreateWorkItemInput): Promise<WorkItem> {
    const active = await deps.repository.list({ archived: false });
    const column = active.filter((item) => item.state === input.state);
    const position = column.reduce((highest, item) => Math.max(highest, item.position), -1) + 1;
    const now = deps.now().toISOString();

    const workItem: WorkItem = {
      id: deps.newId(),
      boardNumber: await deps.repository.nextBoardNumber(),
      title: input.title,
      notes: input.notes,
      state: input.state,
      position,
      createdAt: now,
      updatedAt: now,
      archivedAt: null,
    };

    await deps.repository.save(workItem);
    return workItem;
  }

  async function updateWorkItem(input: UpdateWorkItemInput): Promise<WorkItem> {
    const existing = await deps.repository.get(input.id);
    if (existing === undefined) {
      throw new NotFoundError('Work item', input.id);
    }

    // `??` (not `||`) so that notes sent as '' clear the notes instead of being ignored.
    const title = input.title ?? existing.title;
    const notes = input.notes ?? existing.notes;
    // Nothing sent, or nothing different: no write, so `updatedAt` only moves on a real edit.
    if (title === existing.title && notes === existing.notes) {
      return existing;
    }

    const updated: WorkItem = { ...existing, title, notes, updatedAt: deps.now().toISOString() };

    await deps.repository.save(updated);
    return updated;
  }

  async function moveWorkItem(input: MoveWorkItemInput): Promise<WorkItem> {
    const existing = await deps.repository.get(input.id);
    if (existing === undefined) {
      throw new NotFoundError('Work item', input.id);
    }

    const active = await deps.repository.list({ archived: false });
    const source = columnOf(active, existing.state);
    const target = columnOf(active, input.state);

    const moved: WorkItem = {
      ...existing,
      state: input.state,
      updatedAt: deps.now().toISOString(),
    };
    const targetAfter = insertAt(target, moved, input.position);
    // Where it really landed: `input.position` may have been past the end.
    const newIndex = targetAfter.findIndex((item) => item.id === existing.id);

    const sameColumn = input.state === existing.state;
    if (sameColumn && newIndex === source.findIndex((item) => item.id === existing.id)) {
      return existing;
    }

    // Leaving a column closes the gap. Within one column, `targetAfter` has already renumbered it.
    const sourceAfter = sameColumn
      ? []
      : source
          .filter((item) => item.id !== existing.id)
          .map((item, position) => ({ ...item, position }));

    await deps.repository.saveMany([...targetAfter, ...sourceAfter]);
    return { ...moved, position: newIndex };
  }

  return { getBoard, createWorkItem, updateWorkItem, moveWorkItem };
}

export type WorkItemService = ReturnType<typeof createWorkItemService>;
