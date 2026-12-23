import { WorkItemStateSchema } from '@personalkanban/shared';
import { useMutation } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { AssigneeInput } from './AssigneeInput';
import { CategorySelect } from './CategorySelect';
import { COLUMN_LABELS } from './column-labels';
import { parseAddItemForm } from './parse-add-item-form';
import { SizeSelect } from './SizeSelect';
import { useTRPC } from './trpc';
import { useRefreshWorkItems } from './use-refresh-work-items';

export function AddItemForm() {
  const trpc = useTRPC();
  const refreshWorkItems = useRefreshWorkItems();
  const [title, setTitle] = useState('');
  const [state, setState] = useState('backlog');
  const [categoryId, setCategoryId] = useState('');
  const [size, setSize] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [formError, setFormError] = useState<string | undefined>(undefined);

  const createItem = useMutation(
    trpc.workItem.create.mutationOptions({
      // Returning the promise keeps the button disabled until the board has refreshed.
      onSuccess: async () => {
        setTitle('');
        await refreshWorkItems();
      },
    }),
  );

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = parseAddItemForm({ title, state, categoryId, size, assignedTo });
    if (!result.success) {
      setFormError(result.message);
      return;
    }
    setFormError(undefined);
    createItem.mutate(result.input);
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}
    >
      <input
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
        }}
        placeholder="What needs doing?"
        aria-label="Title"
      />
      <select
        value={state}
        onChange={(e) => {
          setState(e.target.value);
        }}
        aria-label="Column"
      >
        {WorkItemStateSchema.options.map((option) => (
          <option key={option} value={option}>
            {COLUMN_LABELS[option]}
          </option>
        ))}
      </select>
      <CategorySelect value={categoryId} onChange={setCategoryId} label="Category" />
      <SizeSelect value={size} onChange={setSize} label="Size" />
      <AssigneeInput value={assignedTo} onChange={setAssignedTo} label="Assigned to" />
      <button type="submit" disabled={createItem.isPending}>
        Add
      </button>
      {formError && <p role="alert">{formError}</p>}
      {createItem.isError && <p role="alert">Error: {createItem.error.message}</p>}
    </form>
  );
}
