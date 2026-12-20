import type {
  BillId,
  CategoryId,
  PasswordHash,
  SessionToken,
  TokenHash,
  UserId,
  WorkItemId,
} from '@personalkanban/shared';
import type { BillRepository } from './bill-repository';
import type { CategoryRepository } from './category-repository';
import type { PaymentRepository } from './payment-repository';
import type { SessionRepository } from './session-repository';
import type { TaskQueue } from './task-queue';
import type { UserRepository } from './user-repository';
import type { WorkItemRepository } from './work-item-repository';

export type Clock = () => Date;
export type IdGenerator = () => WorkItemId;

export interface WorkItemDeps {
  repository: WorkItemRepository;
  /** Read only: to check that an item's category exists. */
  categories: Pick<CategoryRepository, 'get'>;
  now: Clock;
  newId: IdGenerator;
  /** One queue for every service that writes to the board, so that their writes take turns. */
  writes: TaskQueue;
}

export interface CategoryDeps {
  categories: CategoryRepository;
  /** To take a deleted category off its items. */
  workItems: Pick<WorkItemRepository, 'list' | 'saveMany'>;
  newCategoryId: () => CategoryId;
  /** The same queue the work item service has. */
  writes: TaskQueue;
}

export interface BillDeps {
  bills: BillRepository;
  payments: PaymentRepository;
  newBillId: () => BillId;
  /** The same queue the work item and category services have. */
  writes: TaskQueue;
}

/** Slow on purpose, and salted: the same password gives a different hash each time. */
export interface PasswordHasher {
  hash(password: string): Promise<PasswordHash>;
  verify(password: string, hash: PasswordHash): Promise<boolean>;
}

/** `core` has no `crypto`, so the app supplies everything that needs it. */
export interface AuthDeps {
  users: UserRepository;
  sessions: SessionRepository;
  passwordHasher: PasswordHasher;
  now: Clock;
  newUserId: () => UserId;
  /** A new secret, long and random enough that it cannot be guessed. */
  newSessionToken: () => SessionToken;
  /** The same token always gives the same hash, so a session can be looked up by it. */
  hashToken: (token: SessionToken) => TokenHash;
}
