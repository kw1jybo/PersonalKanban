import { createAuthRoutes } from '@kw1/tools-ts/server';
import { sessionCookie } from './fastify-context';

export const { requireUser, authRoutes } = createAuthRoutes(sessionCookie);
