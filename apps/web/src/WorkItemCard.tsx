import { WorkItemStateSchema, type WorkItem, type WorkItemState } from '@personalkanban/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { COLUMN_LABELS } from './column-labels';
import { EditItemForm } from './EditItemForm';
import { useTRPC } from './trpc';
import { useRefreshBoard } from './use-refresh-board';

// Larger than any column. The API clamps a position past the end, so this means "put it last".
const END_OF_COLUMN = Number.MAX_SAFE_INTEGER;

interface WorkItemCardProps {
  item: WorkItem;
  /** Where the card sits in its column, counting from 0. */
  index: number;
  columnSize: number;
}

export function WorkItemCard({ item, index, columnSize }: WorkItemCardProps) {
  const trpc = useTRPC();
  const refreshBoard = useRefreshBoard();
  const [isEditing, setIsEditing] = useState(false);
  const moveItem = useMutation(trpc.workItem.move.mutationOptions({ onSuccess: refreshBoard }));
  const name = `PK-${String(item.boardNumber)}`;

  const move = (state: WorkItemState, position: number) => {
    moveItem.mutate({ id: item.id, state, position });
  };

  if (isEditing) {
    return (
      <>
        <small>{name}</small>
        <EditItemForm
          item={item}
          onClose={() => {
            setIsEditing(false);
          }}
        />
      </>
    );
  }

  return (
    <>
      <small>{name}</small>
      <div>{item.title}</div>
      {item.notes !== '' && (
        <p style={{ whiteSpace: 'pre-wrap', color: '#555', margin: '0.25rem 0' }}>{item.notes}</p>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', marginTop: '0.5rem' }}>
        <button
          type="button"
          onClick={() => {
            setIsEditing(true);
          }}
          aria-label={`Edit ${name}`}
        >
          Edit
        </button>
        <button
          type="button"
          onClick={() => {
            move(item.state, index - 1);
          }}
          disabled={moveItem.isPending || index === 0}
          aria-label={`Move ${name} up`}
        >
          ↑
        </button>
        <button
          type="button"
          onClick={() => {
            move(item.state, index + 1);
          }}
          disabled={moveItem.isPending || index === columnSize - 1}
          aria-label={`Move ${name} down`}
        >
          ↓
        </button>
        <select
          value={item.state}
          onChange={(e) => {
            move(WorkItemStateSchema.parse(e.target.value), END_OF_COLUMN);
          }}
          disabled={moveItem.isPending}
          aria-label={`Move ${name} to column`}
        >
          {WorkItemStateSchema.options.map((option) => (
            <option key={option} value={option}>
              {COLUMN_LABELS[option]}
            </option>
          ))}
        </select>
      </div>
      {moveItem.isError && <p role="alert">Error: {moveItem.error.message}</p>}
    </>
  );
}
