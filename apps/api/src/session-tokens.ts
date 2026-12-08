import { createHash, randomBytes } from 'node:crypto';
import {
  SessionTokenSchema,
  TokenHashSchema,
  type SessionToken,
  type TokenHash,
} from '@personalkanban/shared';

/** 256 random bits: far too many to guess. */
export function newSessionToken(): SessionToken {
  return SessionTokenSchema.parse(randomBytes(32).toString('base64url'));
}

/**
 * SHA-256, with no salt and not slow, unlike a password hash. A token is random and long, so there is nothing
 * to guess, and the same token must always give the same hash for its session to be found.
 */
export function hashToken(token: SessionToken): TokenHash {
  return TokenHashSchema.parse(createHash('sha256').update(token).digest('base64url'));
}
