import { Draggable } from '@hello-pangea/dnd';
import {
  WorkItemStateSchema,
  type MoveWorkItemInput,
  type WorkItem,
  type WorkItemState,
} from '@personalkanban/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { AssigneeBadge } from './AssigneeBadge';
import { CategoryHeader } from './CategoryHeader';
import { COLUMN_LABELS } from './column-labels';
import { EditItemForm } from './EditItemForm';
import { itemName } from './item-name';
import { SizeBadge } from './SizeBadge';
import { useTRPC } from './trpc';
import { useRefreshWorkItems } from './use-refresh-work-items';

// Larger than any column. The API clamps a position past the end, so this means "put it last".
const END_OF_COLUMN = Number.MAX_SAFE_INTEGER;

interface WorkItemCardProps {
  item: WorkItem;
  /** Where the card sits in its column, counting from 0. */
  index: number;
  columnSize: number;
  /** Off while the board is narrowed by a search. */
  canReorder: boolean;
  onMove: (move: MoveWorkItemInput) => void;
  /** A move is being saved somewhere on the board. */
  isMoving: boolean;
}

export function WorkItemCard({
  item,
  index,
  columnSize,
  canReorder,
  onMove,
  isMoving,
}: WorkItemCardProps) {
  const trpc = useTRPC();
  const refreshWorkItems = useRefreshWorkItems();
  const [isEditing, setIsEditing] = useState(false);
  const archiveItem = useMutation(
    trpc.workItem.archive.mutationOptions({ onSuccess: refreshWorkItems }),
  );
  // While one change is on its way, the card offers no other.
  const isBusy = isMoving || archiveItem.isPending;
  const name = itemName(item);

  const move = (state: WorkItemState, position: number) => {
    onMove({ id: item.id, state, position });
  };

  return (
    // The board may not change under a drag, so a card cannot be picked up while it is being edited or while
    // a move is being saved.
    <Draggable
      draggableId={item.id}
      index={index}
      isDragDisabled={isBusy || isEditing || !canReorder}
    >
      {(provided) => (
        <li
          ref={provided.innerRef}
          {...provided.draggableProps}
          style={{
            border: '1px solid #ccc',
            borderRadius: 4,
            background: 'white',
            // The library positions a card that is being dragged with this.
            ...provided.draggableProps.style,
          }}
        >
          <CategoryHeader categoryId={item.categoryId} />
          <div style={{ padding: '0.5rem' }}>
            {isEditing ? (
              <>
                <small>{name}</small>
                <EditItemForm
                  item={item}
                  onClose={() => {
                    setIsEditing(false);
                  }}
                />
              </>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <small>{name}</small>
                    {item.size !== null && <SizeBadge size={item.size} />}
                    {item.assignedTo !== null && <AssigneeBadge name={item.assignedTo} />}
                  </span>
                  {canReorder && (
                    // Only this handle starts a drag, so the buttons and the select below keep working.
                    <span
                      {...provided.dragHandleProps}
                      aria-label={`Drag ${name}`}
                      style={{ cursor: 'grab' }}
                    >
                      ⠿
                    </span>
                  )}
                </div>
                <div>{item.title}</div>
                {item.notes !== '' && (
                  <p style={{ whiteSpace: 'pre-wrap', color: '#555', margin: '0.25rem 0' }}>
                    {item.notes}
                  </p>
                )}
                <div
                  style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', marginTop: '0.5rem' }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditing(true);
                    }}
                    disabled={isBusy}
                    aria-label={`Edit ${name}`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      move(item.state, index - 1);
                    }}
                    disabled={isBusy || !canReorder || index === 0}
                    aria-label={`Move ${name} up`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      move(item.state, index + 1);
                    }}
                    disabled={isBusy || !canReorder || index === columnSize - 1}
                    aria-label={`Move ${name} down`}
                  >
                    ↓
                  </button>
                  <select
                    value={item.state}
                    onChange={(e) => {
                      move(WorkItemStateSchema.parse(e.target.value), END_OF_COLUMN);
                    }}
                    disabled={isBusy}
                    aria-label={`Move ${name} to column`}
                  >
                    {WorkItemStateSchema.options.map((option) => (
                      <option key={option} value={option}>
                        {COLUMN_LABELS[option]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      archiveItem.mutate({ id: item.id });
                    }}
                    disabled={isBusy}
                    aria-label={`Archive ${name}`}
                  >
                    Archive
                  </button>
                </div>
                {archiveItem.isError && <p role="alert">Error: {archiveItem.error.message}</p>}
              </>
            )}
          </div>
        </li>
      )}
    </Draggable>
  );
}
