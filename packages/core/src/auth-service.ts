import {
  PublicUserSchema,
  type LoginInput,
  type PublicUser,
  type SessionToken,
  type SetPasswordInput,
  type User,
} from '@personalkanban/shared';
import type { AuthDeps } from './deps';
import { TooManyAttemptsError, UnauthorizedError } from './errors';
import { createTaskQueue } from './task-queue';

export const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;
export const MAX_FAILED_LOGINS = 5;
export const LOGIN_PAUSE_MS = 60 * 1000;

/** What signing in gives back: the token to hand to the browser, and who it belongs to. */
export interface SignIn {
  token: SessionToken;
  expiresAt: string;
  user: PublicUser;
}

export function createAuthService(deps: AuthDeps) {
  // Sign-ins take turns. Otherwise many sent at once would all be checked before the first failure had been
  // counted. A password change made through this service takes a turn too.
  const queue = createTaskQueue();
  let failuresInARow = 0;
  let pausedUntil = 0;

  /** The account, if these are its username and password. */
  async function findByCredentials({ username, password }: LoginInput): Promise<User | undefined> {
    const user = await deps.users.get();
    if (user?.username !== username) {
      // Spend the time a real check would, so the speed of a reply does not tell whether the name exists.
      await deps.passwordHasher.hash(password);
      return undefined;
    }
    const matches = await deps.passwordHasher.verify(password, user.passwordHash);
    return matches ? user : undefined;
  }

  async function login(input: LoginInput): Promise<SignIn> {
    const now = deps.now().getTime();
    // A refused attempt is not checked or counted, so it does not make the pause longer.
    if (now < pausedUntil) {
      throw new TooManyAttemptsError();
    }

    const user = await findByCredentials(input);
    if (user === undefined) {
      failuresInARow += 1;
      // The count stays up after a pause, so each further failure starts another.
      if (failuresInARow >= MAX_FAILED_LOGINS) {
        pausedUntil = now + LOGIN_PAUSE_MS;
      }
      throw new UnauthorizedError('Wrong username or password');
    }

    const token = deps.newSessionToken();
    const tokenHash = deps.hashToken(token);
    const expiresAt = new Date(now + SESSION_LIFETIME_MS).toISOString();
    await deps.sessions.save({ tokenHash, userId: user.id, expiresAt });

    // `pnpm set-password` is another process, which the queue cannot hold back. It may have changed the account
    // and cleared the sessions while the password was being checked, before this one was saved. Reading the
    // account again catches that. A change made after this read clears the session itself.
    const current = await deps.users.get();
    if (current?.passwordHash !== user.passwordHash) {
      await deps.sessions.delete(tokenHash);
      throw new UnauthorizedError('Wrong username or password');
    }
    failuresInARow = 0;

    // Parsing with the public schema drops the password hash.
    return { token, expiresAt, user: PublicUserSchema.parse(user) };
  }

  /** Who this token signs in, or `undefined` if it is unknown or has expired. */
  async function authenticate(token: SessionToken): Promise<PublicUser | undefined> {
    const session = await deps.sessions.get(deps.hashToken(token));
    if (session === undefined) {
      return undefined;
    }
    if (Date.parse(session.expiresAt) <= deps.now().getTime()) {
      await deps.sessions.delete(session.tokenHash);
      return undefined;
    }

    const user = await deps.users.get();
    return user?.id === session.userId ? PublicUserSchema.parse(user) : undefined;
  }

  /** Signing out a token that is not signed in does nothing. */
  async function logout(token: SessionToken): Promise<void> {
    await deps.sessions.delete(deps.hashToken(token));
  }

  /** Creates the account, or replaces its username and password and signs out every session. */
  async function setPassword(input: SetPasswordInput): Promise<PublicUser> {
    const existing = await deps.users.get();
    const user: User = {
      id: existing?.id ?? deps.newUserId(),
      username: input.username,
      passwordHash: await deps.passwordHasher.hash(input.password),
    };

    await deps.users.save(user);
    await deps.sessions.deleteAll();
    return PublicUserSchema.parse(user);
  }

  return {
    login: (input: LoginInput) => queue(() => login(input)),
    setPassword: (input: SetPasswordInput) => queue(() => setPassword(input)),
    authenticate,
    logout,
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
