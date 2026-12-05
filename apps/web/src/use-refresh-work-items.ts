import { useQueryClient } from '@tanstack/react-query';
import { useTRPC } from './trpc';

/**
 * Returns a function that marks every work-item query (the board and the archive) stale, so TanStack
 * Query fetches them again. Await it to keep a mutation pending until the new data on screen has arrived.
 */
export function useRefreshWorkItems(): () => Promise<void> {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries(trpc.workItem.pathFilter());
}
