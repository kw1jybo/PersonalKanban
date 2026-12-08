import type { User } from '@personalkanban/shared';

/** Stores the account. There is at most one. */
export interface UserRepository {
  /** The account, or `undefined` before it has been set up. */
  get(): Promise<User | undefined>;
  /** Stores the account, replacing the one before it. */
  save(user: User): Promise<void>;
}
