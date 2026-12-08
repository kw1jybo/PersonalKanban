import type { AppRouter } from '@personalkanban/api';
import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { TRPCClientError, type TRPCClient } from '@trpc/client';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';

function isApiError(error: unknown): error is TRPCClientError<AppRouter> {
  return error instanceof TRPCClientError;
}

/** The API's answer to a request that needs a session and has none that works. */
export function isUnauthorized(error: unknown): boolean {
  return isApiError(error) && error.data?.code === 'UNAUTHORIZED';
}

const MAX_RETRIES = 3;

/**
 * The app's query cache. A session can end while the board is open, so any refused request makes it
 * ask again who is signed in. The answer is then "nobody", and that shows the sign-in page.
 */
export function createQueryClient(trpcClient: TRPCClient<AppRouter>): QueryClient {
  const onError = (error: unknown): void => {
    if (isUnauthorized(error)) {
      void queryClient.invalidateQueries(trpc.auth.me.queryFilter());
    }
  };

  const queryClient: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: {
        // Asking again cannot help a request that was refused.
        retry: (failureCount, error) => !isUnauthorized(error) && failureCount < MAX_RETRIES,
      },
    },
  });
  const trpc = createTRPCOptionsProxy<AppRouter>({ client: trpcClient, queryClient });

  return queryClient;
}
