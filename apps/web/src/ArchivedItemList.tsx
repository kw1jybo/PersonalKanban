import type { WorkItem } from '@personalkanban/shared';
import { ArchivedItemRow } from './ArchivedItemRow';
import { CategoryHeader } from './CategoryHeader';

export function ArchivedItemList({ items }: { items: readonly WorkItem[] }) {
  return (
    <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: '0.5rem' }}>
      {items.map((item) => (
        <li key={item.id} style={{ border: '1px solid #ccc', borderRadius: 4 }}>
          <CategoryHeader categoryId={item.categoryId} />
          <div style={{ padding: '0.5rem' }}>
            <ArchivedItemRow item={item} />
          </div>
        </li>
      ))}
    </ul>
  );
}
