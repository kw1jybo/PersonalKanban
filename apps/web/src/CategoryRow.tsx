import type { Category } from '@personalkanban/shared';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { CategoryBadge } from './CategoryBadge';
import { CategoryForm } from './CategoryForm';
import { useTRPC } from './trpc';
import { useRefreshCategories } from './use-refresh-categories';
import { useRefreshWorkItems } from './use-refresh-work-items';

export function CategoryRow({ category }: { category: Category }) {
  const trpc = useTRPC();
  const refreshCategories = useRefreshCategories();
  const refreshWorkItems = useRefreshWorkItems();
  const [mode, setMode] = useState<'show' | 'edit' | 'confirm-delete'>('show');
  const updateCategory = useMutation(
    trpc.category.update.mutationOptions({
      onSuccess: async () => {
        await refreshCategories();
        setMode('show');
      },
    }),
  );
  const deleteCategory = useMutation(
    trpc.category.delete.mutationOptions({
      // Its items have changed too.
      onSuccess: () => Promise.all([refreshCategories(), refreshWorkItems()]),
    }),
  );

  return (
    <>
      {mode === 'edit' ? (
        <CategoryForm
          initial={category}
          submitLabel="Save"
          nameLabel={`Name of ${category.name}`}
          isSaving={updateCategory.isPending}
          onSave={(input) => {
            updateCategory.mutate({ id: category.id, ...input });
          }}
          onCancel={() => {
            updateCategory.reset();
            setMode('show');
          }}
        />
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ marginRight: 'auto' }}>
            <CategoryBadge category={category} />
          </span>
          {mode === 'confirm-delete' ? (
            <>
              <span>Delete this category? Its items stay, without one.</span>
              <button
                type="button"
                // The safe choice gets the focus that the Delete button had.
                autoFocus
                onClick={() => {
                  setMode('show');
                }}
                disabled={deleteCategory.isPending}
                aria-label={`Cancel deleting ${category.name}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteCategory.mutate({ id: category.id });
                }}
                disabled={deleteCategory.isPending}
                aria-label={`Yes, delete ${category.name}`}
              >
                Yes, delete
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setMode('edit');
                }}
                aria-label={`Edit ${category.name}`}
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('confirm-delete');
                }}
                aria-label={`Delete ${category.name}`}
              >
                Delete
              </button>
            </>
          )}
        </div>
      )}
      {updateCategory.isError && <p role="alert">Error: {updateCategory.error.message}</p>}
      {deleteCategory.isError && <p role="alert">Error: {deleteCategory.error.message}</p>}
    </>
  );
}
