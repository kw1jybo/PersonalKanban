import { randomUUID } from 'node:crypto';
import {
  createWorkItemService,
  InMemoryWorkItemRepository,
  type Clock,
  type WorkItemService,
} from '@personalkanban/core';
import {
  BoardSchema,
  WorkItemIdSchema,
  WorkItemSchema,
  type Board,
  type WorkItem,
} from '@personalkanban/shared';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { expect } from 'vitest';
import { z } from 'zod';
import { buildServer } from '../src/server';

export const FIXED_CLOCK_DATE = () => new Date('2026-01-02T03:04:05.000Z');
export const FIXED_CLOCK_DATE_STRING = FIXED_CLOCK_DATE().toISOString();

export const FIXED_CLOCK_DATE_ARCHIVED = () => new Date('2026-02-02T03:04:05.000Z');
export const FIXED_CLOCK_DATE_STRING_ARCHIVED = FIXED_CLOCK_DATE_ARCHIVED().toISOString();

export const FIXED_CLOCK_DATE_RESTORED = () => new Date('2026-03-02T03:04:05.000Z');
export const FIXED_CLOCK_DATE_STRING_RESTORED = FIXED_CLOCK_DATE_RESTORED().toISOString();

/** An empty in-memory service. */
export function makeTestService(now: Clock = FIXED_CLOCK_DATE): WorkItemService {
  return createWorkItemService({
    repository: new InMemoryWorkItemRepository(),
    now,
    newId: () => WorkItemIdSchema.parse(randomUUID()),
  });
}

export interface TestApp {
  app: FastifyInstance;
  /** Moves the server's clock, so a test can tell `createdAt` from a later `updatedAt`. */
  setNow: (date: Date) => void;
}

/**
 * A server with an empty in-memory board, logging off and a clock the test controls, starting at
 * `FIXED_CLOCK_DATE`. Close the app after the test.
 */
export async function makeTestApp(): Promise<TestApp> {
  let current = FIXED_CLOCK_DATE();
  const workItemService = makeTestService(() => current);
  const app = await buildServer({ logLevel: 'silent', workItemService });

  return {
    app,
    setNow: (date) => {
      current = date;
    },
  };
}

/** The `data` inside a successful tRPC response. */
export function resultData(res: LightMyRequestResponse): unknown {
  return res.json<{ result: { data: unknown } }>().result.data;
}

const ErrorBodySchema = z.object({ error: z.object({ message: z.string() }) });
const IssuesSchema = z.array(z.object({ code: z.string(), path: z.array(z.string()) }));

/**
 * The zod code and field path of each problem in a request that failed input validation. zod's English
 * message is left out, so an upgrade that rewords it breaks no test.
 */
export function validationIssues(res: LightMyRequestResponse): z.infer<typeof IssuesSchema> {
  // tRPC sends the list of problems as a JSON string inside the error message.
  const { error } = ErrorBodySchema.parse(res.json());
  return IssuesSchema.parse(JSON.parse(error.message));
}

/** Fetches the board, failing the test unless the request succeeds. */
export async function getBoard(app: FastifyInstance): Promise<Board> {
  const res = await app.inject({ method: 'GET', url: '/trpc/workItem.board' });

  expect(res.statusCode).toBe(200);
  return BoardSchema.parse(resultData(res));
}

export async function expectEmptyBoard(app: FastifyInstance): Promise<void> {
  const res = await app.inject({ method: 'GET', url: '/trpc/workItem.board' });

  expect(res.statusCode).toBe(200);
  // The raw data, not `BoardSchema.parse`, which would drop any unexpected extra property.
  expect(resultData(res)).toStrictEqual({
    backlog: [],
    todo: [],
    in_progress: [],
    blocked: [],
    done: [],
  });
}

/** Fetches the archived items, failing the test unless the request succeeds. */
export async function getArchived(app: FastifyInstance): Promise<WorkItem[]> {
  const res = await app.inject({ method: 'GET', url: '/trpc/workItem.archived' });

  expect(res.statusCode).toBe(200);
  return z.array(WorkItemSchema).parse(resultData(res));
}

type ItemMutation = 'create' | 'update' | 'move' | 'archive' | 'restore' | 'delete';

/** Calls a mutation that replies with one item, failing the test unless the request succeeds. */
async function mutateItem(
  app: FastifyInstance,
  mutation: ItemMutation,
  payload: object,
): Promise<WorkItem> {
  const res = await app.inject({ method: 'POST', url: `/trpc/workItem.${mutation}`, payload });

  expect(res.statusCode).toBe(200);
  return WorkItemSchema.parse(resultData(res));
}

/** Creates an item through the API. `payload` is loose so a test can send what a client shouldn't. */
export function createItem(app: FastifyInstance, payload: object): Promise<WorkItem> {
  return mutateItem(app, 'create', payload);
}

export function updateItem(app: FastifyInstance, payload: object): Promise<WorkItem> {
  return mutateItem(app, 'update', payload);
}

export function moveItem(app: FastifyInstance, payload: object): Promise<WorkItem> {
  return mutateItem(app, 'move', payload);
}

export function archiveItem(app: FastifyInstance, payload: object): Promise<WorkItem> {
  return mutateItem(app, 'archive', payload);
}

export function restoreItem(app: FastifyInstance, payload: object): Promise<WorkItem> {
  return mutateItem(app, 'restore', payload);
}

export function deleteItem(app: FastifyInstance, payload: object): Promise<WorkItem> {
  return mutateItem(app, 'delete', payload);
}

/** Three items in every column except blocked, titled 'Item <state> <n>' with n counting across the board. */
export async function fillBoardWithItems(app: FastifyInstance): Promise<void> {
  let j = 0;
  // skip blocked state for a 0 item column.
  for (const state of ['backlog', 'todo', 'in_progress', 'done'] as const) {
    for (let i = 0; i < 3; i++, j++) {
      await createItem(app, { title: `Item ${state} ${String(j)}`, notes: '', state });
    }
  }
}

export function itemAt(items: readonly WorkItem[], index: number): WorkItem {
  const found = items[index];
  if (found === undefined) {
    throw new Error(`No item at index ${String(index)}`);
  }
  return found;
}

export interface RejectedIdCase {
  name: string;
  sent: { id?: string };
  code: string;
}

/** Requests that every procedure taking only an id must refuse with 400. */
export const REJECTED_ID_CASES: readonly RejectedIdCase[] = [
  { name: 'a missing id', sent: {}, code: 'invalid_type' },
  { name: 'an empty id', sent: { id: '' }, code: 'too_small' },
];
