import type {
  AuthService,
  BillService,
  CategoryService,
  WorkItemService,
} from '@personalkanban/core';
import type { PublicUser, SessionToken } from '@personalkanban/shared';

/** The session cookie of one request, without saying how HTTP carries it. */
export interface SessionCookie {
  /** The token the request arrived with, if any. */
  token: SessionToken | undefined;
  /** Sends the browser a token to keep until it expires. */
  set: (token: SessionToken, expiresAt: string) => void;
  clear: () => void;
}

export interface Context {
  /** Who is signed in, or `undefined`. */
  user: PublicUser | undefined;
  sessionCookie: SessionCookie;
  auth: AuthService;
  workItems: WorkItemService;
  categories: CategoryService;
  bills: BillService;
}
