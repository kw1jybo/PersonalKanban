import type { Session, TokenHash } from '@personalkanban/shared';
import type { SessionRepository } from './session-repository';

export class InMemorySessionRepository implements SessionRepository {
  private readonly sessions = new Map<TokenHash, Session>();

  get(tokenHash: TokenHash): Promise<Session | undefined> {
    const session = this.sessions.get(tokenHash);
    return Promise.resolve(session === undefined ? undefined : { ...session });
  }

  save(session: Session): Promise<void> {
    this.sessions.set(session.tokenHash, { ...session });
    return Promise.resolve();
  }

  delete(tokenHash: TokenHash): Promise<void> {
    this.sessions.delete(tokenHash);
    return Promise.resolve();
  }

  deleteAll(): Promise<void> {
    this.sessions.clear();
    return Promise.resolve();
  }
}
