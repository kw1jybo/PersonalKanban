import type { CategoryId } from '@personalkanban/shared';
import { CATEGORY_STYLES } from './category-styles';
import { useCategories } from './use-categories';

/** The band across the top of an item: its category's name on its colour. Nothing for an item without one. */
export function CategoryHeader({ categoryId }: { categoryId: CategoryId | null }) {
  const category = useCategories().find((candidate) => candidate.id === categoryId);
  if (category === undefined) {
    return null;
  }
  const { background, text } = CATEGORY_STYLES[category.colour];

  return (
    <div
      style={{
        background,
        color: text,
        padding: '0.25rem 0.5rem',
        fontSize: '0.8rem',
        fontWeight: 'bold',
        borderRadius: '3px 3px 0 0',
        overflowWrap: 'anywhere',
      }}
    >
      {category.name}
    </div>
  );
}
