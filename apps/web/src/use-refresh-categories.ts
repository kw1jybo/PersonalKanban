import { useQueryClient } from '@tanstack/react-query';
import { useTRPC } from './trpc';

/** Returns a function that marks the category list stale, so TanStack Query fetches it again. */
export function useRefreshCategories(): () => Promise<void> {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries(trpc.category.pathFilter());
}
