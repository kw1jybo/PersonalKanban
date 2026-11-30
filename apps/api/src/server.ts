import type { WorkItemService } from '@personalkanban/core';
import { fastifyTRPCPlugin, type FastifyTRPCPluginOptions } from '@trpc/server/adapters/fastify';
import Fastify, { type FastifyInstance } from 'fastify';
import { createWorkItemServiceForApp } from './composition';
import { makeCreateContext } from './fastify-context';
import { appRouter, type AppRouter } from './router';

export interface ServerOptions {
  logLevel?: string;
  /** Lets a test supply its own service; the real one is built when this is left out. */
  workItemService?: WorkItemService;
}

export async function buildServer(options: ServerOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: options.logLevel ?? 'info' } });
  const workItems = options.workItemService ?? createWorkItemServiceForApp();

  app.get('/health', () => ({ status: 'ok' }));

  await app.register(fastifyTRPCPlugin, {
    prefix: '/trpc',
    trpcOptions: {
      router: appRouter,
      createContext: makeCreateContext(workItems),
      onError({ path, error }) {
        app.log.error({ path, err: error }, 'tRPC handler failed');
      },
    } satisfies FastifyTRPCPluginOptions<AppRouter>['trpcOptions'],
  });

  return app;
}
