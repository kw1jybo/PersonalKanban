import { UnauthorizedError, type AuthService } from '@personalkanban/core';
import { LoginInputSchema, PublicUserSchema, type PublicUser } from '@personalkanban/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { sessionCookie } from './fastify-context';
import { ApiErrorSchema } from './rest-errors';

/** Who the request's cookie signs in. Refuses the request if the answer is nobody. */
export async function requireUser(
  auth: AuthService,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<PublicUser> {
  const { token } = sessionCookie(request, reply);
  const user = token === undefined ? undefined : await auth.authenticate(token);
  if (user === undefined) {
    throw new UnauthorizedError('Sign in first');
  }
  return user;
}

/** `/auth/...`: the REST way to sign in and out, with the same session cookie the web app uses. */
export const authRoutes: FastifyPluginCallbackZod<{ auth: AuthService }> = (
  app,
  { auth },
  done,
) => {
  app.post(
    '/auth/login',
    {
      schema: {
        summary: 'Sign in. The reply sets the session cookie',
        security: [],
        body: LoginInputSchema,
        response: {
          200: PublicUserSchema,
          400: ApiErrorSchema,
          401: ApiErrorSchema,
          429: ApiErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const { token, expiresAt, user } = await auth.login(request.body);
      sessionCookie(request, reply).set(token, expiresAt);
      return user;
    },
  );

  app.post(
    '/auth/logout',
    { schema: { summary: 'Sign out', security: [], response: { 204: z.undefined() } } },
    async (request, reply) => {
      const cookie = sessionCookie(request, reply);
      if (cookie.token !== undefined) {
        await auth.logout(cookie.token);
      }
      cookie.clear();
      return reply.status(204).send();
    },
  );

  app.get(
    '/auth/me',
    {
      schema: {
        summary: 'Who is signed in',
        response: { 200: PublicUserSchema, 401: ApiErrorSchema },
      },
    },
    (request, reply) => requireUser(auth, request, reply),
  );

  done();
};
