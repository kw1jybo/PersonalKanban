import {
  BillIdSchema,
  BillSchema,
  CategoryIdSchema,
  CategorySchema,
  PasswordHashSchema,
  PaymentSchema,
  SessionTokenSchema,
  TokenHashSchema,
  UserIdSchema,
  WorkItemIdSchema,
  WorkItemNumberSchema,
  type Bill,
  type Board,
  type Category,
  type Payment,
  type SetPasswordInput,
  type WorkItem,
  type WorkItemState,
} from '@personalkanban/shared';
import { createAuthService, type AuthService } from '../src/auth-service';
import type { BillRepository } from '../src/bill-repository';
import { createBillService, type BillService } from '../src/bill-service';
import type { CategoryRepository } from '../src/category-repository';
import { createCategoryService, type CategoryService } from '../src/category-service';
import type { Clock, IdGenerator, PasswordHasher } from '../src/deps';
import { InMemoryBillRepository } from '../src/in-memory-bill-repository';
import { InMemoryCategoryRepository } from '../src/in-memory-category-repository';
import { InMemoryPaymentRepository } from '../src/in-memory-payment-repository';
import { InMemorySessionRepository } from '../src/in-memory-session-repository';
import { InMemoryUserRepository } from '../src/in-memory-user-repository';
import { InMemoryWorkItemRepository } from '../src/in-memory-work-item-repository';
import type { PaymentRepository } from '../src/payment-repository';
import type { SessionRepository } from '../src/session-repository';
import { createTaskQueue } from '../src/task-queue';
import type { UserRepository } from '../src/user-repository';
import type { WorkItemRepository } from '../src/work-item-repository';
import { createWorkItemService, type WorkItemService } from '../src/work-item-service';

export const FIXED_CLOCK_DATE = () => new Date('2026-01-02T03:04:05.000Z');
export const FIXED_CLOCK_DATE_STRING = FIXED_CLOCK_DATE().toISOString();

export const FIXED_CLOCK_DATE_ARCHIVED = () => new Date('2026-02-02T03:04:05.000Z');
export const FIXED_CLOCK_DATE_STRING_ARCHIVED = FIXED_CLOCK_DATE_ARCHIVED().toISOString();

export const FIXED_CLOCK_DATE_RESTORED = () => new Date('2026-03-02T03:04:05.000Z');
export const FIXED_CLOCK_DATE_STRING_RESTORED = FIXED_CLOCK_DATE_RESTORED().toISOString();

type WorkItemOverrides = Omit<Partial<WorkItem>, 'id'> & { id?: string };

export function makeWorkItem({ id = 'item-1', ...overrides }: WorkItemOverrides = {}): WorkItem {
  return {
    id: WorkItemIdSchema.parse(id),
    boardNumber: WorkItemNumberSchema.parse(1),
    title: 'A title',
    notes: '',
    state: 'backlog',
    categoryId: null,
    size: null,
    assignedTo: null,
    position: 0,
    createdAt: FIXED_CLOCK_DATE_STRING,
    updatedAt: FIXED_CLOCK_DATE_STRING,
    archivedAt: null,
    ...overrides,
  };
}

export function makeCategory(overrides: Partial<Record<keyof Category, unknown>> = {}): Category {
  return CategorySchema.parse({ id: 'category-1', name: 'Home', colour: 'blue', ...overrides });
}

/** A monthly bill due on the 15th from January 2026. Overrides are plain values, checked by the parse. */
export function makeBill(overrides: Partial<Record<keyof Bill, unknown>> = {}): Bill {
  return BillSchema.parse({
    id: 'bill-1',
    name: 'Rent',
    amountCents: null,
    notes: '',
    frequency: 'monthly',
    due: { kind: 'day', day: 15 },
    firstMonth: '2026-01',
    lastMonth: null,
    ...overrides,
  });
}

/** A payment of the monthly bill for December 2026, marked on the 10th. */
export function makePayment(overrides: Partial<Record<keyof Payment, unknown>> = {}): Payment {
  return PaymentSchema.parse({
    billId: 'bill-1',
    period: '2026-12',
    paidOn: '2026-12-10',
    amountCents: null,
    ...overrides,
  });
}

export function makeIdGenerator(): IdGenerator {
  let ct = 0;
  return () => {
    ct += 1;
    return WorkItemIdSchema.parse(`id-${String(ct)}`);
  };
}

export function makeFixedClock(): Clock {
  return FIXED_CLOCK_DATE;
}

export interface TestService {
  repository: WorkItemRepository;
  service: WorkItemService;
  categories: CategoryRepository;
  /** On the same queue as `service`, as in the app. Its ids count category-1, category-2... */
  categoryService: CategoryService;
  bills: BillRepository;
  payments: PaymentRepository;
  /** On the same queue as `service`, as in the app. Its ids count bill-1, bill-2... */
  billService: BillService;
  /** Moves the service's clock, so a test can tell `createdAt` from a later `updatedAt`. */
  setNow: (date: Date) => void;
}

/** A fresh in-memory service. The clock starts at `FIXED_CLOCK_DATE` and ids count id-1, id-2... */
export function makeTestService(): TestService {
  let current = FIXED_CLOCK_DATE();
  const repository = new InMemoryWorkItemRepository();
  const writes = createTaskQueue();
  const categories = new InMemoryCategoryRepository();
  const service = createWorkItemService({
    repository,
    categories,
    now: () => current,
    newId: makeIdGenerator(),
    writes,
  });
  let categoryCount = 0;
  const categoryService = createCategoryService({
    categories,
    workItems: repository,
    newCategoryId: () => {
      categoryCount += 1;
      return CategoryIdSchema.parse(`category-${String(categoryCount)}`);
    },
    writes,
  });
  const bills = new InMemoryBillRepository();
  const payments = new InMemoryPaymentRepository();
  let billCount = 0;
  const billService = createBillService({
    bills,
    payments,
    newBillId: () => {
      billCount += 1;
      return BillIdSchema.parse(`bill-${String(billCount)}`);
    },
    writes,
  });
  return {
    repository,
    service,
    categories,
    categoryService,
    bills,
    payments,
    billService,
    setNow: (date) => {
      current = date;
    },
  };
}

/** A moment this long after `FIXED_CLOCK_DATE`, where the test services' clocks start. */
export function msAfterStart(milliseconds: number): Date {
  return new Date(FIXED_CLOCK_DATE().getTime() + milliseconds);
}

export const TEST_CREDENTIALS: SetPasswordInput = {
  username: 'ada',
  password: 'correct horse battery',
};

/** Quick and readable, unlike a real hasher: the "hash" of `abc` is `hashed:abc`. */
export function makeFakePasswordHasher(): PasswordHasher {
  return {
    hash: (password) => Promise.resolve(PasswordHashSchema.parse(`hashed:${password}`)),
    verify: (password, hash) => Promise.resolve(hash === `hashed:${password}`),
  };
}

export interface TestAuthService {
  service: AuthService;
  users: UserRepository;
  sessions: SessionRepository;
  passwordHasher: PasswordHasher;
  /** Moves the service's clock, to reach the end of a pause or of a session. */
  setNow: (date: Date) => void;
}

/**
 * A fresh in-memory auth service with no account yet: `await service.setPassword(TEST_CREDENTIALS)` makes one.
 * The clock starts at `FIXED_CLOCK_DATE`, the user is user-1, tokens count token-1, token-2... and the hash of
 * a token is `hash-of-token-1`.
 * Give it another one's storage to stand for a second process on the same database.
 */
export function makeTestAuthService(
  storage?: Pick<TestAuthService, 'users' | 'sessions'>,
): TestAuthService {
  let current = FIXED_CLOCK_DATE();
  let userCount = 0;
  let tokenCount = 0;
  const users = storage?.users ?? new InMemoryUserRepository();
  const sessions = storage?.sessions ?? new InMemorySessionRepository();
  const passwordHasher = makeFakePasswordHasher();
  const service = createAuthService({
    users,
    sessions,
    passwordHasher,
    now: () => current,
    newUserId: () => {
      userCount += 1;
      return UserIdSchema.parse(`user-${String(userCount)}`);
    },
    newSessionToken: () => {
      tokenCount += 1;
      return SessionTokenSchema.parse(`token-${String(tokenCount)}`);
    },
    hashToken: (token) => TokenHashSchema.parse(`hash-of-${token}`),
  });
  return {
    service,
    users,
    sessions,
    passwordHasher,
    setNow: (date) => {
      current = date;
    },
  };
}

export function itemAt(items: readonly WorkItem[], index: number): WorkItem {
  const found = items[index];
  if (found === undefined) {
    throw new Error(`No item at index ${String(index)}`);
  }
  return found;
}

export function withoutColumns(board: Board, excludedStates: readonly WorkItemState[]): Board {
  const copy = { ...board };
  for (const state of excludedStates) {
    copy[state] = [];
  }
  return copy;
}

export async function fillBoardWithItems(service: WorkItemService): Promise<void> {
  let j = 0;
  // skip blocked state for a 0 item column.
  for (const state of ['backlog', 'todo', 'in_progress', 'done'] as const) {
    for (let i = 0; i < 3; i++, j++) {
      await service.createWorkItem({
        categoryId: null,
        size: null,
        assignedTo: null,
        title: `Item ${state} ${String(j)}`,
        notes: '',
        state,
      });
    }
  }
}
