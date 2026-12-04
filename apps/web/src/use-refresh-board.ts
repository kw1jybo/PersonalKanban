import { useQueryClient } from '@tanstack/react-query';
import { useTRPC } from './trpc';

/**
 * Returns a function that marks the board stale, so TanStack Query fetches it again. Await it to keep a
 * mutation pending until the new board has arrived.
 */
export function useRefreshBoard(): () => Promise<void> {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries(trpc.workItem.board.queryFilter());
}
