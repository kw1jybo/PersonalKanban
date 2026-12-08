import { SessionTokenSchema } from '@personalkanban/shared';
import { describe, expect, it } from 'vitest';
import { hashToken, newSessionToken } from '../src/session-tokens';

describe('newSessionToken', () => {
  it('gives 256 bits as URL-safe text, which can go in a cookie as it is', () => {
    const token = newSessionToken();

    expect(token).toMatch(/^[\w-]{43}$/);
  });

  it('gives a new token every time', () => {
    const tokens = Array.from({ length: 100 }, () => newSessionToken());

    expect(new Set(tokens).size).toBe(100);
  });
});

describe('hashToken', () => {
  // Stored sessions are found by this hash, so changing how it is made would sign everyone out.
  it('gives the SHA-256 of the token', () => {
    const hash = hashToken(SessionTokenSchema.parse('abc'));

    expect(hash).toBe('ungWv48Bz-pBQUDeXa4iI7ADYaOWF3qctBD_YfIAFa0');
  });
});
