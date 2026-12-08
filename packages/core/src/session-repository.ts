import type { Session, TokenHash } from '@personalkanban/shared';

/** Stores sign-ins, found by the hash of their token. */
export interface SessionRepository {
  get(tokenHash: TokenHash): Promise<Session | undefined>;
  save(session: Session): Promise<void>;
  /** Does nothing if there is no such session. */
  delete(tokenHash: TokenHash): Promise<void>;
  deleteAll(): Promise<void>;
}
