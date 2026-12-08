import fastifyCookie from '@fastify/cookie';
import { fastifyTRPCPlugin, type FastifyTRPCPluginOptions } from '@trpc/server/adapters/fastify';
import Fastify, { type FastifyInstance } from 'fastify';
import { createAppServices } from './composition';
import { makeCreateContext, type ContextServices } from './fastify-context';
import { appRouter, type AppRouter } from './router';

export interface ServerOptions {
  logLevel?: string;
  /** Where everything is stored. Left out, it goes to a database in memory, which ends with the server. */
  databaseFile?: string;
  /** Lets a test supply its own services; no database is opened then. */
  services?: ContextServices;
}

export async function buildServer(options: ServerOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: { level: options.logLevel ?? 'info' } });

  let services = options.services;
  if (services === undefined) {
    const created = await createAppServices(options.databaseFile ?? ':memory:');
    app.addHook('onClose', created.close);
    services = created;
  }

  app.get('/health', () => ({ status: 'ok' }));

  // Before tRPC, so that its requests arrive with their cookies read.
  await app.register(fastifyCookie);

  await app.register(fastifyTRPCPlugin, {
    prefix: '/trpc',
    trpcOptions: {
      router: appRouter,
      createContext: makeCreateContext(services),
      onError({ path, error }) {
        app.log.error({ path, err: error }, 'tRPC handler failed');
      },
    } satisfies FastifyTRPCPluginOptions<AppRouter>['trpcOptions'],
  });

  return app;
}
