import { describe, expect, it, vi } from 'vitest';
import type { AuthService } from '../src/auth-service';
import { DomainError, TooManyAttemptsError, UnauthorizedError } from '../src/errors';
import * as th from './test-fixtures';

const WRONG = { ...th.TEST_CREDENTIALS, password: 'not the password' };

async function makeServiceWithAccount(): Promise<th.TestAuthService> {
  const fixture = th.makeTestAuthService();
  await fixture.service.setPassword(th.TEST_CREDENTIALS);
  return fixture;
}

async function failSignIns(service: AuthService, times: number): Promise<void> {
  for (let i = 0; i < times; i++) {
    await expect(service.login(WRONG)).rejects.toThrow(UnauthorizedError);
  }
}

describe('AuthService.login after failures', () => {
  it('still lets the right password in after 4 failures', async () => {
    const { service } = await makeServiceWithAccount();
    await failSignIns(service, 4);

    const signIn = await service.login(th.TEST_CREDENTIALS);

    expect(signIn.token).toBe('token-1');
  });

  it('refuses even the right password after 5, without checking it', async () => {
    const { service, passwordHasher } = await makeServiceWithAccount();
    await failSignIns(service, 5);
    const verify = vi.spyOn(passwordHasher, 'verify');

    const result = service.login(th.TEST_CREDENTIALS);

    await expect(result).rejects.toThrow(TooManyAttemptsError);
    expect(verify).not.toHaveBeenCalled();
  });

  it('is still paused just before a minute is up', async () => {
    const { service, setNow } = await makeServiceWithAccount();
    await failSignIns(service, 5);
    setNow(th.msAfterStart(59_999));

    const result = service.login(th.TEST_CREDENTIALS);

    await expect(result).rejects.toThrow(TooManyAttemptsError);
  });

  it('lets the right password in when the minute is up, however often it was tried', async () => {
    const { service, setNow } = await makeServiceWithAccount();
    await failSignIns(service, 5);
    setNow(th.msAfterStart(59_999));
    // A refused attempt must not start the minute again.
    await expect(service.login(WRONG)).rejects.toThrow(TooManyAttemptsError);
    setNow(th.msAfterStart(60_000));

    const signIn = await service.login(th.TEST_CREDENTIALS);

    expect(signIn.token).toBe('token-1');
  });

  it('pauses again after one more failure', async () => {
    const { service, setNow } = await makeServiceWithAccount();
    await failSignIns(service, 5);
    setNow(th.msAfterStart(60_000));
    await failSignIns(service, 1);

    const result = service.login(th.TEST_CREDENTIALS);

    await expect(result).rejects.toThrow(TooManyAttemptsError);
  });

  it('starts counting again after a success', async () => {
    const { service } = await makeServiceWithAccount();
    await failSignIns(service, 4);
    await service.login(th.TEST_CREDENTIALS);
    await failSignIns(service, 4);

    const signIn = await service.login(th.TEST_CREDENTIALS);

    expect(signIn.token).toBe('token-2');
  });

  it('checks only 5 of the guesses sent all at once', async () => {
    const { service } = await makeServiceWithAccount();

    const results = await Promise.allSettled(Array.from({ length: 7 }, () => service.login(WRONG)));
    const outcomes = results.map((result) =>
      result.status === 'rejected' && result.reason instanceof DomainError
        ? result.reason.code
        : result.status,
    );

    expect(outcomes).toEqual([
      ...Array<string>(5).fill('UNAUTHORIZED'),
      ...Array<string>(2).fill('TOO_MANY_ATTEMPTS'),
    ]);
  });
});
