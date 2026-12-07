import type { DropResult } from '@hello-pangea/dnd';
import { MoveWorkItemInputSchema, type MoveWorkItemInput } from '@personalkanban/shared';

/**
 * Turns a drop into the move to send to `workItem.move`, or `undefined` when there is nothing to send: the
 * card was dropped outside every column (or the drag was cancelled), or it was put back where it started.
 *
 * Each column's `droppableId` is its state, and a card's `draggableId` is its id. The schema turns those
 * strings into a known state and a branded id, so an unknown column or an empty id throws.
 */
export function dropToMove(
  drop: Pick<DropResult, 'draggableId' | 'source' | 'destination'>,
): MoveWorkItemInput | undefined {
  const { source, destination } = drop;
  if (destination === null) {
    return undefined;
  }
  if (destination.droppableId === source.droppableId && destination.index === source.index) {
    return undefined;
  }

  return MoveWorkItemInputSchema.parse({
    id: drop.draggableId,
    state: destination.droppableId,
    position: destination.index,
  });
}
