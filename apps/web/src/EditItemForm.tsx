import type { WorkItem } from '@personalkanban/shared';
import { useMutation } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { AssigneeInput } from './AssigneeInput';
import { CategorySelect } from './CategorySelect';
import { parseEditItemForm } from './parse-edit-item-form';
import { SizeSelect } from './SizeSelect';
import { useTRPC } from './trpc';
import { useRefreshWorkItems } from './use-refresh-work-items';

interface EditItemFormProps {
  item: WorkItem;
  onClose: () => void;
}

// Mounted only while a card is being edited, so each edit starts from the item's current values.
export function EditItemForm({ item, onClose }: EditItemFormProps) {
  const trpc = useTRPC();
  const refreshWorkItems = useRefreshWorkItems();
  const [title, setTitle] = useState(item.title);
  const [notes, setNotes] = useState(item.notes);
  const [categoryId, setCategoryId] = useState<string>(item.categoryId ?? '');
  const [size, setSize] = useState<string>(item.size ?? '');
  const [assignedTo, setAssignedTo] = useState<string>(item.assignedTo ?? '');
  const [formError, setFormError] = useState<string | undefined>(undefined);

  const updateItem = useMutation(
    trpc.workItem.update.mutationOptions({
      // Close only after the board has the new values, so the card never flashes the old ones.
      onSuccess: async () => {
        await refreshWorkItems();
        onClose();
      },
    }),
  );

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = parseEditItemForm({ title, notes, categoryId, size, assignedTo });
    if (!result.success) {
      setFormError(result.message);
      return;
    }
    setFormError(undefined);
    updateItem.mutate({ id: item.id, ...result.changes });
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '0.5rem' }}>
      <input
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
        }}
        aria-label="Edit title"
        style={{ minWidth: 0 }}
      />
      <textarea
        value={notes}
        onChange={(e) => {
          setNotes(e.target.value);
        }}
        placeholder="Notes"
        aria-label="Edit notes"
        rows={3}
        style={{ minWidth: 0, resize: 'vertical' }}
      />
      <CategorySelect value={categoryId} onChange={setCategoryId} label="Edit category" />
      <SizeSelect value={size} onChange={setSize} label="Edit size" />
      <AssigneeInput value={assignedTo} onChange={setAssignedTo} label="Edit assigned to" />
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button type="submit" disabled={updateItem.isPending}>
          Save
        </button>
        <button type="button" onClick={onClose} disabled={updateItem.isPending}>
          Cancel
        </button>
      </div>
      {formError && <p role="alert">{formError}</p>}
      {updateItem.isError && <p role="alert">Error: {updateItem.error.message}</p>}
    </form>
  );
}
