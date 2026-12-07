import { DragDropContext, Droppable, type DropResult } from '@hello-pangea/dnd';
import { WorkItemStateSchema } from '@personalkanban/shared';
import { useQuery } from '@tanstack/react-query';
import { COLUMN_LABELS } from './column-labels';
import { dropToMove } from './drop-to-move';
import { useTRPC } from './trpc';
import { useMoveWorkItem } from './use-move-work-item';
import { WorkItemCard } from './WorkItemCard';

export function Board() {
  const trpc = useTRPC();
  const board = useQuery(trpc.workItem.board.queryOptions());
  const moveItem = useMoveWorkItem();

  if (board.isPending) {
    return <p>Loading…</p>;
  }
  if (board.isError) {
    return <p role="alert">Error: {board.error.message}</p>;
  }

  const onDragEnd = (drop: DropResult) => {
    const move = dropToMove(drop);
    if (move !== undefined) {
      moveItem.mutate(move);
    }
  };

  return (
    <>
      {moveItem.isError && <p role="alert">Error: {moveItem.error.message}</p>}
      <DragDropContext onDragEnd={onDragEnd}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '1rem' }}>
          {WorkItemStateSchema.options.map((state) => (
            <section
              key={state}
              style={{
                border: '1px solid #bbb',
                borderRadius: 6,
                padding: '0 0.5rem 0.5rem',
                background: '#f6f6f6',
                // Lets the drop area below fill the box, down to the bottom of the tallest column.
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <h2>{COLUMN_LABELS[state]}</h2>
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
                    {board.data[state].map((item, index) => (
                      <WorkItemCard
                        key={item.id}
                        item={item}
                        index={index}
                        columnSize={board.data[state].length}
                        onMove={moveItem.mutate}
                        isMoving={moveItem.isPending}
                      />
                    ))}
                    {provided.placeholder}
                  </ul>
                )}
              </Droppable>
            </section>
          ))}
        </div>
      </DragDropContext>
    </>
  );
}
