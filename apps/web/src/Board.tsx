import { DragDropContext, Droppable, type DropResult } from '@hello-pangea/dnd';
import { WorkItemStateSchema } from '@personalkanban/shared';
import { useQuery } from '@tanstack/react-query';
import { filterBoard, type ItemFilter } from './board-search';
import { COLUMN_LABELS } from './column-labels';
import { dropToMove } from './drop-to-move';
import { useTRPC } from './trpc';
import { useMoveWorkItem } from './use-move-work-item';
import { WorkItemCard } from './WorkItemCard';

interface BoardProps {
  /** Shows only the matching items. `undefined` shows them all. */
  filter: ItemFilter | undefined;
}

export function Board({ filter }: BoardProps) {
  const trpc = useTRPC();
  const board = useQuery(trpc.workItem.board.queryOptions());
  const moveItem = useMoveWorkItem();

  if (board.isPending) {
    return <p>Loading…</p>;
  }
  if (board.isError) {
    return <p role="alert">Error: {board.error.message}</p>;
  }

  const shown = filter === undefined ? board.data : filterBoard(board.data, filter);
  // Among hidden cards "up one place" has no clear meaning, so a narrowed board cannot be reordered.
  const canReorder = filter === undefined;
  const nothingMatches = !canReorder && Object.values(shown).every((column) => column.length === 0);

  const onDragEnd = (drop: DropResult) => {
    const move = dropToMove(drop);
    if (move !== undefined) {
      moveItem.mutate(move);
    }
  };

  return (
    <>
      {moveItem.isError && <p role="alert">Error: {moveItem.error.message}</p>}
      {nothingMatches && <p role="status">No items on the board match your search</p>}
      {!canReorder && !nothingMatches && (
        <p>Reordering is off while you search. A card can still be moved to another column.</p>
      )}
      <DragDropContext onDragEnd={onDragEnd}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '1rem' }}>
          {WorkItemStateSchema.options.map((state) => (
            <section
              key={state}
              style={{
                // Lets the drop area below fill the box, down to the bottom of the tallest column.
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <h2 style={{ textAlign: 'center' }}>
                {COLUMN_LABELS[state]} ({shown[state].length})
              </h2>
              <div
                style={{
                  border: '1px solid #bbb',
                  borderRadius: 6,
                  padding: '0.5rem',
                  background: '#f6f6f6',
                  // Fills the rest of the column, so every box ends at the same height.
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <Droppable droppableId={state}>
                  {(provided, snapshot) => (
                    <ul
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      style={{
                        listStyle: 'none',
                        margin: 0,
                        padding: '0.25rem',
                        display: 'grid',
                        gap: '0.5rem',
                        // The whole rest of the box is the drop area, empty column or not.
                        flex: 1,
                        minHeight: '6rem',
                        alignContent: 'start',
                        borderRadius: 4,
                        // Shows which column the card will land in.
                        background: snapshot.isDraggingOver ? '#dbeafe' : 'transparent',
                        outline: snapshot.isDraggingOver ? '2px dashed #3b82f6' : 'none',
                      }}
                    >
                      {shown[state].map((item, index) => (
                        <WorkItemCard
                          key={item.id}
                          item={item}
                          index={index}
                          columnSize={shown[state].length}
                          canReorder={canReorder}
                          onMove={moveItem.mutate}
                          isMoving={moveItem.isPending}
                        />
                      ))}
                      {provided.placeholder}
                    </ul>
                  )}
                </Droppable>
              </div>
            </section>
          ))}
        </div>
      </DragDropContext>
    </>
  );
}
