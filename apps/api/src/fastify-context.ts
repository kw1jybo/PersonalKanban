import '@fastify/cookie'; // Adds `cookies`, `setCookie` and `clearCookie` to Fastify's types.
import { SessionTokenSchema } from '@personalkanban/shared';
import type { CreateFastifyContextOptions } from '@trpc/server/adapters/fastify';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AppServices } from './composition';
import type { Context, SessionCookie } from './context';

export const SESSION_COOKIE = 'pk_session';

export type ContextServices = Pick<AppServices, 'auth' | 'workItems' | 'categories' | 'bills'>;

/** The session cookie of a request, for tRPC and for the REST routes. */
export function sessionCookie(req: FastifyRequest, res: FastifyReply): SessionCookie {
  const sent = SessionTokenSchema.safeParse(req.cookies[SESSION_COOKIE]);
  const options = {
    path: '/',
    // Page scripts cannot read it, so a script injected into the page cannot steal the session.
    httpOnly: true,
    // The browser leaves it off requests that another site starts, which stops cross-site request forgery.
    sameSite: 'strict',
    // Over HTTPS only, when the request came that way. Plain HTTP has to work on your own machine.
    secure: req.protocol === 'https',
  } as const;

  return {
    token: sent.success ? sent.data : undefined,
    set: (token, expiresAt) => {
      res.setCookie(SESSION_COOKIE, token, { ...options, expires: new Date(expiresAt) });
    },
    clear: () => {
      res.clearCookie(SESSION_COOKIE, options);
    },
  };
}

/**
 * tRPC calls the function this returns once per request. The services are created once, when the server
 * starts, and every request's context points at those same instances.
 */
export function makeCreateContext({ auth, workItems, categories, bills }: ContextServices) {
  return async (request: CreateFastifyContextOptions): Promise<Context> => {
    const cookie = sessionCookie(request.req, request.res);
    const user = cookie.token === undefined ? undefined : await auth.authenticate(cookie.token);
    return { user, sessionCookie: cookie, auth, workItems, categories, bills };
  };
}
