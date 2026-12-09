import type { Category } from '@personalkanban/shared';
import { useQuery } from '@tanstack/react-query';
import { useTRPC } from './trpc';

/**
 * The categories, for showing them on items. Empty until they arrive: an item can be shown without its
 * header for a moment, so nothing waits for this.
 */
export function useCategories(): readonly Category[] {
  const trpc = useTRPC();
  const categories = useQuery(trpc.category.list.queryOptions());
  return categories.data ?? [];
}
