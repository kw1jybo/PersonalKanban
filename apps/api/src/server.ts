import type { WorkItemService } from '@personalkanban/core';
import { fastifyTRPCPlugin, type FastifyTRPCPluginOptions } from '@trpc/server/adapters/fastify';
import Fastify, { type FastifyInstance } from 'fastify';
import { createAppServices } from './composition';
import { makeCreateContext } from './fastify-context';
import { appRouter, type AppRouter } from './router';

export interface ServerOptions {
  logLevel?: string;
  /** Where work items are stored. Left out, they go to a database in memory, which ends with the server. */
  databaseFile?: string;
  /** Lets a test supply its own service; no database is opened then. */
  workItemService?: WorkItemService;
}

export async function buildServer(options: ServerOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: options.logLevel ?? 'info' } });

  let workItems = options.workItemService;
  if (workItems === undefined) {
    const services = await createAppServices(options.databaseFile ?? ':memory:');
    app.addHook('onClose', services.close);
    workItems = services.workItems;
  }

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
