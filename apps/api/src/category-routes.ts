import {
  CategoryIdSchema,
  CategorySchema,
  CreateCategoryInputSchema,
  UpdateCategoryInputSchema,
} from '@personalkanban/shared';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { requireUser } from './auth-routes';
import type { ContextServices } from './fastify-context';
import { ApiErrorSchema } from '@kw1/tools-ts/server';

const CategoryParamsSchema = z.object({ id: CategoryIdSchema });

// The id arrives in the address, so the body is the shared input without it.
const UpdateBodySchema = UpdateCategoryInputSchema.omit({ id: true });

// What the description lists for each kind of route, besides success.
const SIGNED_IN_ERRORS = { 401: ApiErrorSchema };
const NAME_ERRORS = { 400: ApiErrorSchema, 401: ApiErrorSchema, 409: ApiErrorSchema };

/** The categories. Every route here needs a signed-in user. */
export const categoryRoutes: FastifyPluginCallbackZod<ContextServices> = (
  app,
  { auth, categories },
  done,
) => {
  // Before the body is read, as in `workItemRoutes`.
  app.addHook('onRequest', async (request, reply) => {
    await requireUser(auth, request, reply);
  });

  app.get(
    '/categories',
    {
      schema: {
        summary: 'The categories, by name',
        response: { 200: z.array(CategorySchema), ...SIGNED_IN_ERRORS },
      },
    },
    () => categories.listCategories(),
  );

  app.post(
    '/categories',
    {
      schema: {
        summary: 'Create a category',
        body: CreateCategoryInputSchema,
        response: { 201: CategorySchema, ...NAME_ERRORS },
      },
    },
    async (request, reply) => reply.status(201).send(await categories.createCategory(request.body)),
  );

  app.patch(
    '/categories/:id',
    {
      schema: {
        summary: "Change a category's name or colour",
        params: CategoryParamsSchema,
        body: UpdateBodySchema,
        response: { 200: CategorySchema, ...NAME_ERRORS, 404: ApiErrorSchema },
      },
    },
    (request) => categories.updateCategory({ ...request.body, id: request.params.id }),
  );

  app.delete(
    '/categories/:id',
    {
      schema: {
        summary: 'Remove a category',
        params: CategoryParamsSchema,
        response: { 204: z.undefined(), ...SIGNED_IN_ERRORS, 404: ApiErrorSchema },
      },
    },
    async (request, reply) => {
      await categories.deleteCategory(request.params);
      return reply.status(204).send();
    },
  );

  done();
};
