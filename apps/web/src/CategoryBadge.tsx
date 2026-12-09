import type { Category } from '@personalkanban/shared';
import { CATEGORY_STYLES } from './category-styles';

/** A category's name on its colour. */
export function CategoryBadge({ category }: { category: Pick<Category, 'name' | 'colour'> }) {
  const { background, text } = CATEGORY_STYLES[category.colour];

  return (
    <span style={{ background, color: text, borderRadius: 4, padding: '0.125rem 0.5rem' }}>
      {category.name}
    </span>
  );
}
