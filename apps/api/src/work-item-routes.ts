import {
  BoardSchema,
  CreateWorkItemInputSchema,
  MoveWorkItemInputSchema,
  UpdateWorkItemInputSchema,
  WorkItemReferenceSchema,
  WorkItemSchema,
  WorkItemSearchSchema,
} from '@personalkanban/shared';
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { requireUser } from './auth-routes';
import type { ContextServices } from './fastify-context';
import { ApiErrorSchema } from '@kw1/tools-ts/server';

// Which item is meant comes from the address: `PK-12` or the id.
const ItemParamsSchema = z.object({
  id: WorkItemReferenceSchema.describe('The item name, such as PK-12, or its id'),
});

// The id arrives in the address, so each body is the shared input without it.
const UpdateBodySchema = UpdateWorkItemInputSchema.omit({ id: true });
const MoveBodySchema = MoveWorkItemInputSchema.omit({ id: true });

// Everything in an address is text, so the flag is read from words such as `true` and `false`.
const SearchQuerySchema = WorkItemSearchSchema.extend({
  includeArchived: z.stringbool().default(false),
});

// What the description lists for each kind of route, besides success.
const SIGNED_IN_ERRORS = { 401: ApiErrorSchema };
const ITEM_ERRORS = { 400: ApiErrorSchema, 401: ApiErrorSchema, 404: ApiErrorSchema };
const STATE_ERRORS = { ...ITEM_ERRORS, 409: ApiErrorSchema };

/** The board and its items. Every route here needs a signed-in user. */
export const workItemRoutes: FastifyPluginCallbackZod<ContextServices> = (
  app,
  { auth, workItems },
  done,
) => {
  // For every route in this plugin, and before the body is read, so a stranger learns nothing from it.
  app.addHook('onRequest', async (request, reply) => {
    await requireUser(auth, request, reply);
  });

  const idOf = (params: z.infer<typeof ItemParamsSchema>) => workItems.resolveId(params.id);

  app.get(
    '/board',
    {
      schema: {
        summary: 'The items on the board, by column',
        response: { 200: BoardSchema, ...SIGNED_IN_ERRORS },
      },
    },
    () => workItems.getBoard(),
  );

  app.get(
    '/archive',
    {
      schema: {
        summary: 'The archived items, latest first',
        response: { 200: z.array(WorkItemSchema), ...SIGNED_IN_ERRORS },
      },
    },
    () => workItems.listArchived(),
  );

  app.get(
    '/items',
    {
      schema: {
        summary: 'Search the items by text and category',
        querystring: SearchQuerySchema,
        response: { 200: z.array(WorkItemSchema), 400: ApiErrorSchema, ...SIGNED_IN_ERRORS },
      },
    },
    (request) => workItems.searchWorkItems(request.query),
  );

  app.post(
    '/items',
    {
      schema: {
        summary: 'Create an item at the end of a column',
        body: CreateWorkItemInputSchema,
        response: { 201: WorkItemSchema, 400: ApiErrorSchema, ...SIGNED_IN_ERRORS },
      },
    },
    async (request, reply) => reply.status(201).send(await workItems.createWorkItem(request.body)),
  );

  app.patch(
    '/items/:id',
    {
      schema: {
        summary: "Change an item's title, notes, category, size or who it is assigned to",
        params: ItemParamsSchema,
        body: UpdateBodySchema,
        response: { 200: WorkItemSchema, ...STATE_ERRORS },
      },
    },
    async (request) =>
      workItems.updateWorkItem({ ...request.body, id: await idOf(request.params) }),
  );

  app.post(
    '/items/:id/move',
    {
      schema: {
        summary: 'Move an item to a position in a column',
        params: ItemParamsSchema,
        body: MoveBodySchema,
        response: { 200: WorkItemSchema, ...STATE_ERRORS },
      },
    },
    async (request) => workItems.moveWorkItem({ ...request.body, id: await idOf(request.params) }),
  );

  app.post(
    '/items/:id/archive',
    {
      schema: {
        summary: 'Take an item off the board',
        params: ItemParamsSchema,
        response: { 200: WorkItemSchema, ...ITEM_ERRORS },
      },
    },
    async (request) => workItems.archiveWorkItem({ id: await idOf(request.params) }),
  );

  app.post(
    '/items/:id/restore',
    {
      schema: {
        summary: 'Put an archived item back on the board',
        params: ItemParamsSchema,
        response: { 200: WorkItemSchema, ...ITEM_ERRORS },
      },
    },
    async (request) => workItems.restoreWorkItem({ id: await idOf(request.params) }),
  );

  app.delete(
    '/items/:id',
    {
      schema: {
        summary: 'Remove an archived item for good',
        params: ItemParamsSchema,
        response: { 204: z.undefined(), ...STATE_ERRORS },
      },
    },
    async (request, reply) => {
      await workItems.deleteWorkItem({ id: await idOf(request.params) });
      return reply.status(204).send();
    },
  );

  done();
};
