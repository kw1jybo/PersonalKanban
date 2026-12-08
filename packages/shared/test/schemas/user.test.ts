import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  LoginInputSchema,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PasswordHashSchema,
  PublicUserSchema,
  SetPasswordInputSchema,
  USERNAME_MAX_LENGTH,
  UserIdSchema,
  UsernameSchema,
  type PasswordHash,
  type PublicUser,
  type UserId,
  type WorkItemId,
} from '../../src/index';

describe('UserIdSchema', () => {
  it('rejects empty ids', () => {
    expect(UserIdSchema.safeParse('').success).toBe(false);
  });

  it('WorkItemId is a distinct type, not a plain string or another id', () => {
    expectTypeOf<string>().not.toExtend<WorkItemId>(); // a plain string is not a WorkItemId
    expectTypeOf<UserId>().not.toExtend<WorkItemId>(); // a UserId is not a WorkItemId
    expectTypeOf<WorkItemId>().toExtend<string>(); // but a WorkItemId is still a string
  });
});

describe('UsernameSchema', () => {
  it('trims and lowercases', () => {
    const parsed = UsernameSchema.parse('  Ada  ');
    expect(parsed).toBe('ada');
  });

  it('accepts names up to the maximum length', () => {
    const maxLengthName = 'a'.repeat(USERNAME_MAX_LENGTH);
    const parsed = UsernameSchema.parse(maxLengthName);
    expect(parsed).toBe(maxLengthName);
  });

  it('accepts names with spaces inside', () => {
    const parsed = UsernameSchema.parse('Ada Lovelace');
    expect(parsed).toBe('ada lovelace');
  });

  it('accepts names with non-ASCII characters', () => {
    const parsed = UsernameSchema.parse('Ada Lovelace 💻');
    expect(parsed).toBe('ada lovelace 💻');
  });

  it('accepts names when trimmed to the maximum length', () => {
    const nameWithSpaces = '  ' + 'a'.repeat(USERNAME_MAX_LENGTH) + '  ';
    const parsed = UsernameSchema.parse(nameWithSpaces);
    expect(parsed).toBe('a'.repeat(USERNAME_MAX_LENGTH));
  });

  // failure cases

  it.each([
    ['a whitespace-only name', '  '],
    ['a name too long', 'a'.repeat(USERNAME_MAX_LENGTH + 1)],
  ])('rejects %s', (_name, username) => {
    const result = UsernameSchema.safeParse(username);

    expect(result.success).toBe(false);
  });
});

describe('PasswordHashSchema', () => {
  it('rejects empty hashes', () => {
    expect(PasswordHashSchema.safeParse('').success).toBe(false);
  });

  it('PasswordHash is a distinct type, so a plain password cannot be stored as one', () => {
    expectTypeOf<string>().not.toExtend<PasswordHash>();
  });
});

describe('PublicUserSchema', () => {
  it('drops the password hash', () => {
    const stored = { id: 'user-1', username: 'ada', passwordHash: 'a-hash' };

    const parsed = PublicUserSchema.parse(stored);

    expect(parsed).toEqual({ id: 'user-1', username: 'ada' });
  });

  it('has no password hash in its type', () => {
    expectTypeOf<PublicUser>().not.toHaveProperty('passwordHash');
  });
});

describe('LoginInputSchema', () => {
  it.each([
    ['a one-character password', 'x'],
    ['a password at the maximum length', 'x'.repeat(PASSWORD_MAX_LENGTH)],
    ['a password with spaces, kept as typed', '  two words  '],
  ])('accepts %s', (_name, password) => {
    const parsed = LoginInputSchema.parse({ username: '  Ada ', password });

    expect(parsed).toEqual({ username: 'ada', password });
  });

  // failure cases

  it.each([
    ['an empty password', { username: 'ada', password: '' }],
    ['a password too long', { username: 'ada', password: 'x'.repeat(PASSWORD_MAX_LENGTH + 1) }],
    ['an empty username', { username: '  ', password: 'x' }],
  ])('rejects %s', (_name, input) => {
    const result = LoginInputSchema.safeParse(input);

    expect(result.success).toBe(false);
  });
});

describe('SetPasswordInputSchema', () => {
  it.each([
    ['a password at the minimum length', 'x'.repeat(PASSWORD_MIN_LENGTH)],
    ['a password at the maximum length', 'x'.repeat(PASSWORD_MAX_LENGTH)],
    ['spaces that count toward the minimum', 'x'.padStart(PASSWORD_MIN_LENGTH, ' ')],
  ])('accepts %s', (_name, password) => {
    const parsed = SetPasswordInputSchema.parse({ username: '  Ada ', password });

    expect(parsed).toEqual({ username: 'ada', password });
  });

  // failure cases

  it.each([
    ['a password too short', { username: 'ada', password: 'x'.repeat(PASSWORD_MIN_LENGTH - 1) }],
    ['a password too long', { username: 'ada', password: 'x'.repeat(PASSWORD_MAX_LENGTH + 1) }],
    ['an empty username', { username: '  ', password: 'x'.repeat(PASSWORD_MIN_LENGTH) }],
  ])('rejects %s', (_name, input) => {
    const result = SetPasswordInputSchema.safeParse(input);

    expect(result.success).toBe(false);
  });
});
