import { createSessionCookie } from '@kw1/tools-ts/server';
import type { CreateFastifyContextOptions } from '@trpc/server/adapters/fastify';
import type { AppServices } from './composition';
import type { Context } from './context';

export const SESSION_COOKIE = 'pk_session';

export type ContextServices = Pick<AppServices, 'auth' | 'workItems' | 'categories'>;

export const sessionCookie = createSessionCookie(SESSION_COOKIE);

/**
 * tRPC calls the function this returns once per request. The services are created once, when the server
 * starts, and every request's context points at those same instances.
 */
export function makeCreateContext({ auth, workItems, categories }: ContextServices) {
  return async (request: CreateFastifyContextOptions): Promise<Context> => {
    const cookie = sessionCookie(request.req, request.res);
    const user = cookie.token === undefined ? undefined : await auth.authenticate(cookie.token);
    return {
      user,
      sessionCookie: cookie,
      auth,
      workItems,
      categories,
      clientAddress: request.req.ip,
    };
  };
}
