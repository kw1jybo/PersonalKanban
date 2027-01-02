import { access } from 'node:fs/promises';
import { join } from 'node:path';
import fastifyCookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import { fastifyTRPCPlugin, type FastifyTRPCPluginOptions } from '@trpc/server/adapters/fastify';
import Fastify, { type FastifyInstance } from 'fastify';
import { createAppServices } from './composition';
import { makeCreateContext, type ContextServices } from './fastify-context';
import { restApi } from './rest-api';
import { appRouter, type AppRouter } from './router';

export interface ServerOptions {
  logLevel?: string;
  /** Where everything is stored. Left out, it goes to a database in memory, which ends with the server. */
  databaseFile?: string;
  /** Lets a test supply its own services; no database is opened then. */
  services?: ContextServices;
  /** The built web app to serve at `/`. Left out, only the API is served. */
  webDirectory?: string;
  /** Believe the `X-Forwarded-*` headers of a proxy in front of the server. */
  trustProxy?: boolean;
}

const trustNearestProxy = (_address: string, hop: number): boolean => hop === 0;

export async function buildServer(options: ServerOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: options.logLevel ?? 'info' },
    // Only the proxy itself, so request.ip is the address it added, not one a caller wrote into X-Forwarded-For.
    trustProxy: options.trustProxy === true ? trustNearestProxy : false,
  });

  let services = options.services;
  if (services === undefined) {
    const created = await createAppServices(options.databaseFile ?? ':memory:');
    app.addHook('onClose', created.close);
    services = created;
  }

  // Quiet, because a container's health check asks every minute.
  app.get('/health', { logLevel: 'warn' }, () => ({ status: 'ok' }));

  // Before tRPC and REST, so that their requests arrive with their cookies read.
  await app.register(fastifyCookie);

  await app.register(restApi, { prefix: '/api', services });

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

  if (options.webDirectory !== undefined) {
    // Fails here, at startup, rather than serving nothing.
    await access(join(options.webDirectory, 'index.html'));
    // `wildcard: false` makes one route per file, so an unknown address still gets its usual 404, which
    // under `/api` is the REST one.
    await app.register(fastifyStatic, { root: options.webDirectory, wildcard: false });
  }

  return app;
}
