import { describe, expect, it, vi } from 'vitest';
import { UnauthorizedError } from '../src/errors';
import * as th from './test-fixtures';

const NEW_CREDENTIALS = { ...th.TEST_CREDENTIALS, password: 'a different long one' };

describe('AuthService.setPassword', () => {
  it('creates the account the first time, storing only the hash of the password', async () => {
    const { service, users } = th.makeTestAuthService();

    const publicUser = await service.setPassword(th.TEST_CREDENTIALS);
    const stored = await users.get();

    expect(publicUser).toEqual({ id: 'user-1', username: 'ada' });
    expect(stored).toEqual({
      id: 'user-1',
      username: 'ada',
      passwordHash: 'hashed:correct horse battery',
    });
  });

  it('changes the username and password of the same account', async () => {
    const { service, users } = th.makeTestAuthService();
    await service.setPassword(th.TEST_CREDENTIALS);

    await service.setPassword({ username: 'grace', password: 'a different long one' });
    const stored = await users.get();

    expect(stored).toEqual({
      id: 'user-1',
      username: 'grace',
      passwordHash: 'hashed:a different long one',
    });
  });

  it('accepts the new password and refuses the old one', async () => {
    const { service } = th.makeTestAuthService();
    await service.setPassword(th.TEST_CREDENTIALS);

    await service.setPassword(NEW_CREDENTIALS);

    await expect(service.login(th.TEST_CREDENTIALS)).rejects.toThrow(UnauthorizedError);
    await expect(service.login(NEW_CREDENTIALS)).resolves.toMatchObject({ token: 'token-1' });
  });

  it('signs out every session', async () => {
    const { service } = th.makeTestAuthService();
    await service.setPassword(th.TEST_CREDENTIALS);
    const first = await service.login(th.TEST_CREDENTIALS);
    const second = await service.login(th.TEST_CREDENTIALS);

    await service.setPassword(NEW_CREDENTIALS);
    const users = [
      await service.authenticate(first.token),
      await service.authenticate(second.token),
    ];

    expect(users).toEqual([undefined, undefined]);
  });

  it('also signs out a sign-in that was still being checked', async () => {
    const { service, passwordHasher } = th.makeTestAuthService();
    await service.setPassword(th.TEST_CREDENTIALS);
    // A real check is slow. This one lets everything else run before it answers.
    vi.spyOn(passwordHasher, 'verify').mockImplementation(async (password, hash) => {
      for (let i = 0; i < 20; i++) {
        await Promise.resolve();
      }
      return hash === `hashed:${password}`;
    });

    const [signIn] = await Promise.all([
      service.login(th.TEST_CREDENTIALS),
      service.setPassword(NEW_CREDENTIALS),
    ]);
    const user = await service.authenticate(signIn.token);

    expect(user).toBeUndefined();
  });
});
