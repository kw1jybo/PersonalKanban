import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type FastifyPluginAsyncZod,
} from 'fastify-type-provider-zod';
import { authRoutes } from './auth-routes';
import { billRoutes } from './bill-routes';
import { categoryRoutes } from './category-routes';
import { SESSION_COOKIE, type ContextServices } from './fastify-context';
import { handleRestError } from './rest-errors';
import { workItemRoutes } from './work-item-routes';

/**
 * The REST API, a second way in to the same services as tRPC. Everything set up here, including the zod
 * validation and the error replies, applies to these routes only.
 */
export const restApi: FastifyPluginAsyncZod<{ services: ContextServices }> = async (
  app,
  { services },
) => {
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.setErrorHandler(handleRestError);
  app.setNotFoundHandler((request, reply) =>
    reply.status(404).send({ message: `No route for ${request.method} ${request.url}` }),
  );

  // Registered before the routes, because it notes each route as it is added. Its document is built from
  // the zod schemas on those routes.
  await app.register(fastifySwagger, {
    openapi: {
      openapi: '3.1.0',
      info: { title: 'Personal Kanban', version: '1' },
      components: {
        securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: SESSION_COOKIE } },
      },
      // Every route needs a session unless it says otherwise.
      security: [{ session: [] }],
    },
    transform: jsonSchemaTransform,
  });
  // A page for reading and trying the API. The document itself is at `docs/json`.
  //
  // `indexPrefix` repeats this plugin's own prefix: without it the page at `/api/docs` asks for its files at
  // `/docs/...` and comes up blank.
  await app.register(fastifySwaggerUi, { routePrefix: '/docs', indexPrefix: app.prefix });

  await app.register(authRoutes, { auth: services.auth });
  await app.register(workItemRoutes, services);
  await app.register(categoryRoutes, services);
  await app.register(billRoutes, services);
};
