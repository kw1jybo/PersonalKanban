import { WorkItemIdSchema, type WorkItemState } from '@personalkanban/shared';
import { describe, expect, it } from 'vitest';
import { dropToMove } from '../src/drop-to-move';

// A place on the board, in the shape the library reports it.
function at(droppableId: string, index: number) {
  return { droppableId, index };
}

interface PlaceCase {
  droppableId: WorkItemState;
  index: number;
}

const OWN_PLACE_CASES: PlaceCase[] = [
  { droppableId: 'backlog', index: 0 },
  { droppableId: 'todo', index: 1 },
  { droppableId: 'done', index: 2 },
];

interface MoveCase {
  name: string;
  from: PlaceCase;
  to: PlaceCase;
}

const MOVE_CASES: MoveCase[] = [
  {
    name: 'later in the same column',
    from: { droppableId: 'todo', index: 1 },
    to: { droppableId: 'todo', index: 3 },
  },
  {
    name: 'earlier in the same column',
    from: { droppableId: 'todo', index: 1 },
    to: { droppableId: 'todo', index: 0 },
  },
  {
    name: 'to another column',
    from: { droppableId: 'todo', index: 1 },
    to: { droppableId: 'done', index: 0 },
  },
  {
    // The same index in a different column is a different place.
    name: 'to another column, at the same index',
    from: { droppableId: 'todo', index: 1 },
    to: { droppableId: 'done', index: 1 },
  },
  {
    name: 'into an empty column',
    from: { droppableId: 'todo', index: 1 },
    to: { droppableId: 'blocked', index: 0 },
  },
];

describe('dropToMove', () => {
  // The library reports `destination: null` for a card dropped outside every column, and when the drag is
  // cancelled with Escape.
  it('gives nothing to send when the card is dropped outside every column', () => {
    const drop = { draggableId: 'item-1', source: at('todo', 1), destination: null };

    const move = dropToMove(drop);

    expect(move).toBeUndefined();
  });

  it.each(OWN_PLACE_CASES)(
    'gives nothing to send when the card is put back where it started: $droppableId $index',
    ({ droppableId, index }) => {
      const drop = {
        draggableId: 'item-1',
        source: at(droppableId, index),
        destination: at(droppableId, index),
      };

      const move = dropToMove(drop);

      expect(move).toBeUndefined();
    },
  );

  it.each(MOVE_CASES)('gives the move to send when the card is dropped $name', ({ from, to }) => {
    const drop = {
      draggableId: 'item-1',
      source: at(from.droppableId, from.index),
      destination: at(to.droppableId, to.index),
    };

    const move = dropToMove(drop);

    expect(move).toStrictEqual({
      id: WorkItemIdSchema.parse('item-1'),
      state: to.droppableId,
      position: to.index,
    });
  });

  it('throws when the column is not a known state', () => {
    const drop = { draggableId: 'item-1', source: at('todo', 1), destination: at('archive', 0) };

    expect(() => dropToMove(drop)).toThrow();
  });

  it('throws when the card has no id', () => {
    const drop = { draggableId: '', source: at('todo', 1), destination: at('done', 0) };

    expect(() => dropToMove(drop)).toThrow();
  });
});
