import { useQueryClient } from '@tanstack/react-query';
import { useTRPC } from './trpc';

/** Returns a function that marks every bill query stale, so TanStack Query fetches them again. */
export function useRefreshBills(): () => Promise<void> {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries(trpc.bill.pathFilter());
}
