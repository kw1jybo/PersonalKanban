import { TokenHashSchema } from '@personalkanban/shared';
import { describe, expect, it, vi } from 'vitest';
import { UnauthorizedError } from '../src/errors';
import * as th from './test-fixtures';

describe('AuthService.login', () => {
  it('signs in with the right username and password', async () => {
    const { service } = th.makeTestAuthService();
    await service.setPassword(th.TEST_CREDENTIALS);

    const signIn = await service.login(th.TEST_CREDENTIALS);

    // The whole reply at once, so a password hash slipping into `user` would fail here too.
    expect(signIn).toEqual({
      token: 'token-1',
      expiresAt: '2026-02-01T03:04:05.000Z', // 30 days after FIXED_CLOCK_DATE
      user: { id: 'user-1', username: 'ada' },
    });
  });

  it('stores the hash of the token, never the token', async () => {
    const { service, sessions } = th.makeTestAuthService();
    await service.setPassword(th.TEST_CREDENTIALS);

    await service.login(th.TEST_CREDENTIALS);
    const underHash = await sessions.get(TokenHashSchema.parse('hash-of-token-1'));
    const underToken = await sessions.get(TokenHashSchema.parse('token-1'));

    expect(underHash).toEqual({
      tokenHash: 'hash-of-token-1',
      userId: 'user-1',
      expiresAt: '2026-02-01T03:04:05.000Z',
    });
    expect(underToken).toBeUndefined();
  });

  // failure cases

  it.each([
    ['a wrong password', { ...th.TEST_CREDENTIALS, password: 'not the password' }],
    ['an unknown username', { ...th.TEST_CREDENTIALS, username: 'grace' }],
  ])('refuses %s, with the same error, and saves no session', async (_name, input) => {
    const { service, sessions } = th.makeTestAuthService();
    await service.setPassword(th.TEST_CREDENTIALS);
    const save = vi.spyOn(sessions, 'save');

    const result = service.login(input);

    await expect(result).rejects.toThrow(UnauthorizedError);
    await expect(result).rejects.toThrow('Wrong username or password');
    expect(save).not.toHaveBeenCalled();
  });

  it('refuses a sign-in before any account exists', async () => {
    const { service } = th.makeTestAuthService();

    const result = service.login(th.TEST_CREDENTIALS);

    await expect(result).rejects.toThrow(UnauthorizedError);
    await expect(result).rejects.toThrow('Wrong username or password');
  });

  it('hashes the password even for an unknown username, so the reply is no quicker', async () => {
    const { service, passwordHasher } = th.makeTestAuthService();
    await service.setPassword(th.TEST_CREDENTIALS);
    const hash = vi.spyOn(passwordHasher, 'hash');

    const result = service.login({ username: 'grace', password: 'a guess' });

    await expect(result).rejects.toThrow(UnauthorizedError);
    expect(hash).toHaveBeenCalledExactlyOnceWith('a guess');
  });
});
