import { randomUUID } from 'node:crypto';
import {
  createAuthService,
  createBillService,
  createCategoryService,
  createTaskQueue,
  createWorkItemService,
  InMemoryBillRepository,
  InMemoryCategoryRepository,
  InMemoryPaymentRepository,
  InMemorySessionRepository,
  InMemoryUserRepository,
  InMemoryWorkItemRepository,
  type AuthService,
  type BillService,
  type CategoryService,
  type Clock,
  type WorkItemService,
} from '@personalkanban/core';
import {
  BillIdSchema,
  BoardSchema,
  CategoryIdSchema,
  PasswordHashSchema,
  SessionTokenSchema,
  UserIdSchema,
  WorkItemIdSchema,
  WorkItemSchema,
  type Board,
  type WorkItem,
} from '@personalkanban/shared';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { expect } from 'vitest';
import { z } from 'zod';
import type { Context } from '../src/context';
import { SESSION_COOKIE } from '../src/fastify-context';
import { buildServer } from '../src/server';
import { hashToken } from '../src/session-tokens';

export const FIXED_CLOCK_DATE = () => new Date('2026-01-02T03:04:05.000Z');
export const FIXED_CLOCK_DATE_STRING = FIXED_CLOCK_DATE().toISOString();

export const FIXED_CLOCK_DATE_ARCHIVED = () => new Date('2026-02-02T03:04:05.000Z');
export const FIXED_CLOCK_DATE_STRING_ARCHIVED = FIXED_CLOCK_DATE_ARCHIVED().toISOString();

export const FIXED_CLOCK_DATE_RESTORED = () => new Date('2026-03-02T03:04:05.000Z');
export const FIXED_CLOCK_DATE_STRING_RESTORED = FIXED_CLOCK_DATE_RESTORED().toISOString();

/** The board and bill services on empty in-memory storage, sharing one write queue as in the app. */
export function makeTestServices(now: Clock = FIXED_CLOCK_DATE): {
  workItems: WorkItemService;
  categories: CategoryService;
  bills: BillService;
} {
  const writes = createTaskQueue();
  const repository = new InMemoryWorkItemRepository();
  const categories = new InMemoryCategoryRepository();
  return {
    workItems: createWorkItemService({
      repository,
      categories,
      now,
      newId: () => WorkItemIdSchema.parse(randomUUID()),
      writes,
    }),
    categories: createCategoryService({
      categories,
      workItems: repository,
      newCategoryId: () => CategoryIdSchema.parse(randomUUID()),
      writes,
    }),
    bills: createBillService({
      bills: new InMemoryBillRepository(),
      payments: new InMemoryPaymentRepository(),
      newBillId: () => BillIdSchema.parse(randomUUID()),
      writes,
    }),
  };
}

export const TEST_CREDENTIALS = { username: 'ada', password: 'correct horse battery' };

/**
 * An auth service on in-memory storage. Its hasher is quick, unlike the real one, and its tokens count
 * test-session-1, test-session-2...
 */
export function makeTestAuth(now: Clock = FIXED_CLOCK_DATE): AuthService {
  let sessions = 0;
  return createAuthService({
    users: new InMemoryUserRepository(),
    sessions: new InMemorySessionRepository(),
    passwordHasher: {
      hash: (password) => Promise.resolve(PasswordHashSchema.parse(`hashed:${password}`)),
      verify: (password, hash) => Promise.resolve(hash === `hashed:${password}`),
    },
    now,
    newUserId: () => UserIdSchema.parse(randomUUID()),
    newSessionToken: () => {
      sessions += 1;
      return SessionTokenSchema.parse(`test-session-${String(sessions)}`);
    },
    hashToken,
  });
}

/** The cookie of the session that `makeTestApp` signs in. */
export const SIGNED_IN = { [SESSION_COOKIE]: 'test-session-1' };

/** The context of a signed-out request, for calling a router without a server. */
export function makeContext(): Context {
  return {
    user: undefined,
    sessionCookie: { token: undefined, set: () => undefined, clear: () => undefined },
    auth: makeTestAuth(),
    ...makeTestServices(),
  };
}

export interface TestApp {
  app: FastifyInstance;
  /** The services behind the server, for a test to spy on. */
  auth: AuthService;
  workItems: WorkItemService;
  categories: CategoryService;
  bills: BillService;
  /** Moves the board's clock, so a test can tell `createdAt` from a later `updatedAt`. */
  setNow: (date: Date) => void;
  /** Moves the clock that sessions expire by. It is separate, so moving the board's signs nobody out. */
  setAuthNow: (date: Date) => void;
}

/**
 * A server with an empty in-memory board, an account with `TEST_CREDENTIALS`, one session signed in (see
 * `SIGNED_IN`), logging off and clocks starting at `FIXED_CLOCK_DATE`. Close the app after the test.
 */
export async function makeTestApp(): Promise<TestApp> {
  let current = FIXED_CLOCK_DATE();
  let authNow = FIXED_CLOCK_DATE();
  const auth = makeTestAuth(() => authNow);
  await auth.setPassword(TEST_CREDENTIALS);
  await auth.login(TEST_CREDENTIALS);
  const { workItems, categories, bills } = makeTestServices(() => current);
  const services = { auth, workItems, categories, bills };
  const app = await buildServer({ logLevel: 'silent', services });

  return {
    app,
    auth,
    workItems,
    categories,
    bills,
    setNow: (date) => {
      current = date;
    },
    setAuthNow: (date) => {
      authNow = date;
    },
  };
}

/** The cookies a reply set, ready to send with the next request. */
export function cookiesFrom(res: LightMyRequestResponse): Record<string, string> {
  return Object.fromEntries(res.cookies.map(({ name, value }) => [name, value]));
}

/** Sends a sign-in, successful or not. */
export function login(
  app: FastifyInstance,
  payload: object = TEST_CREDENTIALS,
): Promise<LightMyRequestResponse> {
  return app.inject({ method: 'POST', url: '/trpc/auth.login', payload });
}

/** Who the server says these cookies sign in. */
export async function whoAmI(
  app: FastifyInstance,
  cookies: Record<string, string> = {},
): Promise<unknown> {
  const res = await app.inject({ method: 'GET', url: '/trpc/auth.me', cookies });

  expect(res.statusCode).toBe(200);
  return resultData(res);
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
export async function getBoard(
  app: FastifyInstance,
  cookies: Record<string, string> = SIGNED_IN,
): Promise<Board> {
  const res = await app.inject({ method: 'GET', url: '/trpc/workItem.board', cookies });

  expect(res.statusCode).toBe(200);
  return BoardSchema.parse(resultData(res));
}

export async function expectEmptyBoard(app: FastifyInstance): Promise<void> {
  const res = await app.inject({
    method: 'GET',
    url: '/trpc/workItem.board',
    cookies: SIGNED_IN,
  });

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
  const res = await app.inject({
    method: 'GET',
    url: '/trpc/workItem.archived',
    cookies: SIGNED_IN,
  });

  expect(res.statusCode).toBe(200);
  return z.array(WorkItemSchema).parse(resultData(res));
}

type ItemMutation = 'create' | 'update' | 'move' | 'archive' | 'restore' | 'delete';

/** Calls a mutation that replies with one item, failing the test unless the request succeeds. */
async function mutateItem(
  app: FastifyInstance,
  mutation: ItemMutation,
  payload: object,
  cookies: Record<string, string> = SIGNED_IN,
): Promise<WorkItem> {
  const url = `/trpc/workItem.${mutation}`;
  const res = await app.inject({ method: 'POST', url, payload, cookies });

  expect(res.statusCode).toBe(200);
  return WorkItemSchema.parse(resultData(res));
}

/** Creates an item through the API. `payload` is loose so a test can send what a client shouldn't. */
export function createItem(
  app: FastifyInstance,
  payload: object,
  cookies?: Record<string, string>,
): Promise<WorkItem> {
  return mutateItem(app, 'create', payload, cookies);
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
