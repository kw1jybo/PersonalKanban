import { useMutation, useQuery } from '@tanstack/react-query';
import { CategoryForm } from './CategoryForm';
import { CategoryRow } from './CategoryRow';
import { useTRPC } from './trpc';
import { useRefreshCategories } from './use-refresh-categories';

export function CategoriesPage() {
  const trpc = useTRPC();
  const refreshCategories = useRefreshCategories();
  const categories = useQuery(trpc.category.list.queryOptions());
  const createCategory = useMutation(trpc.category.create.mutationOptions());

  if (categories.isPending) {
    return <p>Loading…</p>;
  }
  if (categories.isError) {
    return <p role="alert">Error: {categories.error.message}</p>;
  }

  return (
    <>
      <CategoryForm
        initial={{ name: '', colour: 'blue' }}
        submitLabel="Add"
        nameLabel="New category name"
        isSaving={createCategory.isPending}
        onSave={(input, reset) => {
          createCategory.mutate(input, {
            onSuccess: () => {
              reset();
              void refreshCategories();
            },
          });
        }}
      />
      {createCategory.isError && <p role="alert">Error: {createCategory.error.message}</p>}
      {categories.data.length === 0 ? (
        <p>No categories yet</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: '0.5rem' }}>
          {categories.data.map((category) => (
            <li
              key={category.id}
              style={{ border: '1px solid #ccc', borderRadius: 4, padding: '0.5rem' }}
            >
              <CategoryRow category={category} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
