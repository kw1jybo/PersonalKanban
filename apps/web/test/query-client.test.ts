import type { AppRouter } from '@personalkanban/api';
import { TRPCClientError } from '@trpc/client';
import { createTRPCOptionsProxy } from '@trpc/tanstack-react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient, isUnauthorized } from '../src/query-client';
import { createApiClient } from '../src/trpc';

/** The error the API client throws for a refused request. */
function apiError(code: 'UNAUTHORIZED' | 'NOT_FOUND') {
  return TRPCClientError.from<AppRouter>({
    error: { message: 'Refused', code: -32001, data: { code, httpStatus: 401 } },
  });
}

describe('isUnauthorized', () => {
  it.each([
    { name: 'a refused request', error: apiError('UNAUTHORIZED'), expected: true },
    { name: 'another API error', error: apiError('NOT_FOUND'), expected: false },
    { name: 'an ordinary error', error: new Error('UNAUTHORIZED'), expected: false },
    { name: 'nothing', error: undefined, expected: false },
  ])('is $expected for $name', ({ error, expected }) => {
    const result = isUnauthorized(error);

    expect(result).toBe(expected);
  });
});

describe('createQueryClient', () => {
  const client = createApiClient();
  let queryClient: ReturnType<typeof createQueryClient>;
  let meKey: readonly unknown[];

  beforeEach(() => {
    queryClient = createQueryClient(client);
    meKey = createTRPCOptionsProxy<AppRouter>({ client, queryClient }).auth.me.queryKey();
    queryClient.setQueryData(meKey, { id: 'user-1', username: 'ada' });
  });

  function isAskingAgain(): boolean | undefined {
    return queryClient.getQueryState(meKey)?.isInvalidated;
  }

  async function failQuery(error: Error) {
    const queryFn = vi.fn(() => Promise.reject(error));
    await queryClient.query({ queryKey: ['board'], queryFn, retryDelay: 0 }).catch(() => undefined);
    return queryFn;
  }

  async function failMutation(error: Error) {
    const mutation = queryClient
      .getMutationCache()
      .build(queryClient, { mutationFn: () => Promise.reject(error) });
    await mutation.execute(undefined).catch(() => undefined);
  }

  it('asks who is signed in again after a refused query', async () => {
    await failQuery(apiError('UNAUTHORIZED'));

    expect(isAskingAgain()).toBe(true);
  });

  it('asks who is signed in again after a refused change', async () => {
    await failMutation(apiError('UNAUTHORIZED'));

    expect(isAskingAgain()).toBe(true);
  });

  it('leaves the signed-in user alone after any other error', async () => {
    await failMutation(apiError('NOT_FOUND'));

    expect(isAskingAgain()).toBe(false);
  });

  it('does not retry a refused query', async () => {
    const queryFn = await failQuery(apiError('UNAUTHORIZED'));

    expect(queryFn).toHaveBeenCalledTimes(1);
  });
});
