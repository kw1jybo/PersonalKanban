import { SessionTokenSchema, TokenHashSchema, UserIdSchema } from '@personalkanban/shared';
import { describe, expect, it } from 'vitest';
import type { SignIn } from '../src/auth-service';
import * as th from './test-fixtures';

const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

async function makeSignedIn(): Promise<th.TestAuthService & { signIn: SignIn }> {
  const fixture = th.makeTestAuthService();
  await fixture.service.setPassword(th.TEST_CREDENTIALS);
  const signIn = await fixture.service.login(th.TEST_CREDENTIALS);
  return { ...fixture, signIn };
}

describe('AuthService.authenticate', () => {
  it('gives the user a token signs in, without the password hash', async () => {
    const { service, signIn } = await makeSignedIn();

    const user = await service.authenticate(signIn.token);

    expect(user).toEqual({ id: 'user-1', username: 'ada' });
  });

  it.each([
    ['a token nobody was given', 'token-99'],
    ['the stored hash used as a token', 'hash-of-token-1'],
  ])('does not accept %s', async (_name, token) => {
    const { service } = await makeSignedIn();

    const user = await service.authenticate(SessionTokenSchema.parse(token));

    expect(user).toBeUndefined();
  });

  it('accepts a token until just before 30 days are up', async () => {
    const { service, signIn, setNow } = await makeSignedIn();
    setNow(th.msAfterStart(THIRTY_DAYS - 1));

    const user = await service.authenticate(signIn.token);

    expect(user).toEqual({ id: 'user-1', username: 'ada' });
  });

  it('refuses it at 30 days, even if it was used the day before, and removes the session', async () => {
    const { service, sessions, signIn, setNow } = await makeSignedIn();
    setNow(th.msAfterStart(THIRTY_DAYS - 24 * 60 * 60 * 1000));
    await service.authenticate(signIn.token);
    setNow(th.msAfterStart(THIRTY_DAYS));

    const user = await service.authenticate(signIn.token);
    const stored = await sessions.get(TokenHashSchema.parse('hash-of-token-1'));

    expect(user).toBeUndefined();
    expect(stored).toBeUndefined();
  });

  it('refuses a session that belongs to another user id', async () => {
    const { service, users, passwordHasher, signIn } = await makeSignedIn();
    await users.save({
      id: UserIdSchema.parse('someone-else'),
      username: 'ada',
      passwordHash: await passwordHasher.hash('another password'),
    });

    const user = await service.authenticate(signIn.token);

    expect(user).toBeUndefined();
  });
});

describe('AuthService.logout', () => {
  it('signs out that token and leaves the other sessions signed in', async () => {
    const { service, signIn } = await makeSignedIn();
    const other = await service.login(th.TEST_CREDENTIALS);

    await service.logout(signIn.token);
    const signedOut = await service.authenticate(signIn.token);
    const stillIn = await service.authenticate(other.token);

    expect(signedOut).toBeUndefined();
    expect(stillIn).toEqual({ id: 'user-1', username: 'ada' });
  });

  it('does nothing for a token that is not signed in', async () => {
    const { service, signIn } = await makeSignedIn();

    await service.logout(SessionTokenSchema.parse('token-99'));
    const user = await service.authenticate(signIn.token);

    expect(user).toEqual({ id: 'user-1', username: 'ada' });
  });
});
