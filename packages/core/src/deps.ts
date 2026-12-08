import type {
  PasswordHash,
  SessionToken,
  TokenHash,
  UserId,
  WorkItemId,
} from '@personalkanban/shared';
import type { SessionRepository } from './session-repository';
import type { UserRepository } from './user-repository';
import type { WorkItemRepository } from './work-item-repository';

export type Clock = () => Date;
export type IdGenerator = () => WorkItemId;

export interface WorkItemDeps {
  repository: WorkItemRepository;
  now: Clock;
  newId: IdGenerator;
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
