import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  SessionSchema,
  SessionTokenSchema,
  TokenHashSchema,
  type Session,
  type SessionToken,
  type TokenHash,
} from '../../src/index';

const validSession = {
  tokenHash: 'a-token-hash',
  userId: 'user-1',
  expiresAt: '2026-12-08T10:00:00.000Z',
};

describe('SessionTokenSchema and TokenHashSchema', () => {
  it.each([
    ['SessionTokenSchema', SessionTokenSchema],
    ['TokenHashSchema', TokenHashSchema],
  ])('%s rejects an empty string', (_name, schema) => {
    const result = schema.safeParse('');

    expect(result.success).toBe(false);
  });

  it('a token, its hash and a plain string are distinct types', () => {
    expectTypeOf<string>().not.toExtend<SessionToken>();
    expectTypeOf<string>().not.toExtend<TokenHash>();
    expectTypeOf<SessionToken>().not.toExtend<TokenHash>();
    expectTypeOf<TokenHash>().not.toExtend<SessionToken>();
  });
});

describe('SessionSchema', () => {
  it('accepts a complete session', () => {
    const parsed = SessionSchema.parse(validSession);

    expect(parsed).toEqual(validSession);
  });

  it('cannot hold the token itself where its hash belongs', () => {
    expectTypeOf<SessionToken>().not.toExtend<Session['tokenHash']>();
  });

  // failure cases

  it.each([
    ['no token hash', { tokenHash: undefined }],
    ['an empty token hash', { tokenHash: '' }],
    ['no user id', { userId: undefined }],
    ['an empty user id', { userId: '' }],
    ['no expiry', { expiresAt: undefined }],
    ['an expiry in words', { expiresAt: 'tomorrow' }],
    ['an expiry with no time', { expiresAt: '2026-12-08' }],
    ['an expiry with no time zone', { expiresAt: '2026-12-08T10:00:00.000' }],
    ['an expiry with an offset instead of Z', { expiresAt: '2026-12-08T10:00:00.000+01:00' }],
    ['an expiry on a day that does not exist', { expiresAt: '2026-02-30T10:00:00.000Z' }],
    ['an expiry that is a Date object', { expiresAt: new Date('2026-12-08T10:00:00.000Z') }],
  ])('rejects %s', (_name, change) => {
    const result = SessionSchema.safeParse({ ...validSession, ...change });

    expect(result.success).toBe(false);
  });
});
