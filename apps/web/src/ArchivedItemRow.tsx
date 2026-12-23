import type { WorkItem } from '@personalkanban/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { AssigneeBadge } from './AssigneeBadge';
import { COLUMN_LABELS } from './column-labels';
import { itemName } from './item-name';
import { SizeBadge } from './SizeBadge';
import { useTRPC } from './trpc';
import { useRefreshWorkItems } from './use-refresh-work-items';

interface ArchivedItemRowProps {
  item: WorkItem;
}

export function ArchivedItemRow({ item }: ArchivedItemRowProps) {
  const trpc = useTRPC();
  const refreshWorkItems = useRefreshWorkItems();
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const restoreItem = useMutation(
    trpc.workItem.restore.mutationOptions({ onSuccess: refreshWorkItems }),
  );
  const deleteItem = useMutation(
    trpc.workItem.delete.mutationOptions({ onSuccess: refreshWorkItems }),
  );
  const isBusy = restoreItem.isPending || deleteItem.isPending;
  const name = itemName(item);

  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
        <small>{name}</small>
        <span>{item.title}</span>
        {item.size !== null && <SizeBadge size={item.size} />}
        {item.assignedTo !== null && <AssigneeBadge name={item.assignedTo} />}
        <small style={{ color: '#555', marginRight: 'auto' }}>{COLUMN_LABELS[item.state]}</small>
        {isConfirmingDelete ? (
          <>
            <span>Delete for good?</span>
            <button
              type="button"
              // The safe choice gets the focus that the Delete button had.
              autoFocus
              onClick={() => {
                setIsConfirmingDelete(false);
              }}
              disabled={isBusy}
              aria-label={`Cancel deleting ${name}`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                deleteItem.mutate({ id: item.id });
              }}
              disabled={isBusy}
              aria-label={`Yes, delete ${name}`}
            >
              Yes, delete
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                restoreItem.mutate({ id: item.id });
              }}
              disabled={isBusy}
              aria-label={`Restore ${name}`}
            >
              Restore
            </button>
            <button
              type="button"
              onClick={() => {
                setIsConfirmingDelete(true);
              }}
              disabled={isBusy}
              aria-label={`Delete ${name}`}
            >
              Delete
            </button>
          </>
        )}
      </div>
      {restoreItem.isError && <p role="alert">Error: {restoreItem.error.message}</p>}
      {deleteItem.isError && <p role="alert">Error: {deleteItem.error.message}</p>}
    </>
  );
}
