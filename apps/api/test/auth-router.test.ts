import { SessionTokenSchema } from '@personalkanban/shared';
import type { CreateFastifyContextOptions } from '@trpc/server/adapters/fastify';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeCreateContext, SESSION_COOKIE } from '../src/fastify-context';
import * as th from './test-fixtures';

const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
const ADA = { id: expect.any(String) as string, username: 'ada' };

let app: FastifyInstance;
let setAuthNow: (date: Date) => void;

beforeEach(async () => {
  ({ app, setAuthNow } = await th.makeTestApp());
});

afterEach(async () => {
  await app.close();
});

describe('auth.login', () => {
  it('replies with the user and puts the token only in a protected cookie', async () => {
    const res = await th.login(app);

    expect(res.statusCode).toBe(200);
    expect(th.resultData(res)).toEqual(ADA);
    // The second session: `makeTestApp` signed in the first.
    expect(res.cookies).toEqual([
      {
        name: SESSION_COOKIE,
        value: 'test-session-2',
        path: '/',
        httpOnly: true,
        sameSite: 'Strict',
        expires: new Date('2026-02-01T03:04:05.000Z'),
      },
    ]);
    expect(res.body).not.toContain('test-session-2');
  });

  it('treats the username as the account does, whatever its case and spaces', async () => {
    const res = await th.login(app, { ...th.TEST_CREDENTIALS, username: '  ADA ' });

    expect(res.statusCode).toBe(200);
  });

  it.each([
    ['a wrong password', { ...th.TEST_CREDENTIALS, password: 'not it' }, 401],
    ['an unknown username', { ...th.TEST_CREDENTIALS, username: 'grace' }, 401],
    ['an empty password', { ...th.TEST_CREDENTIALS, password: '' }, 400],
    ['no password at all', { username: 'ada' }, 400],
  ])('refuses %s and sets no cookie', async (_name, payload, status) => {
    const res = await th.login(app, payload);

    expect(res.statusCode).toBe(status);
    expect(res.cookies).toEqual([]);
  });

  it('answers 429 after 5 failures, even to the right password', async () => {
    for (let i = 0; i < 5; i++) {
      await th.login(app, { ...th.TEST_CREDENTIALS, password: 'not it' });
    }

    const res = await th.login(app);

    expect(res.statusCode).toBe(429);
    expect(res.cookies).toEqual([]);
  });

  // tRPC can carry many calls in one request, so counting requests would not limit guessing.
  it('counts every guess in a batch', async () => {
    const wrong = { ...th.TEST_CREDENTIALS, password: 'not it' };
    const paths = Array.from({ length: 7 }, () => 'auth.login').join(',');
    const payload = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [i, wrong]));

    const res = await app.inject({ method: 'POST', url: `/trpc/${paths}?batch=1`, payload });
    const codes = res
      .json<{ error: { data: { code: string } } }[]>()
      .map((reply) => reply.error.data.code);

    expect(codes).toEqual([
      ...Array<string>(5).fill('UNAUTHORIZED'),
      ...Array<string>(2).fill('TOO_MANY_REQUESTS'),
    ]);
  });
});

describe('auth.me', () => {
  it('gives the signed-in user, without the password hash', async () => {
    const user = await th.whoAmI(app, th.SIGNED_IN);

    expect(user).toEqual(ADA);
  });

  it.each<[string, Record<string, string>]>([
    ['no cookie', {}],
    ['a token nobody was given', { [SESSION_COOKIE]: 'made-up' }],
    ['an empty cookie', { [SESSION_COOKIE]: '' }],
  ])('gives null for %s', async (_name, cookies) => {
    const user = await th.whoAmI(app, cookies);

    expect(user).toBeNull();
  });

  it('gives null once the session is 30 days old', async () => {
    setAuthNow(new Date(th.FIXED_CLOCK_DATE().getTime() + THIRTY_DAYS));

    const user = await th.whoAmI(app, th.SIGNED_IN);

    expect(user).toBeNull();
  });

  it('is what greet goes by', async () => {
    const input = encodeURIComponent(JSON.stringify({ name: 'Ada' }));

    const res = await app.inject({
      method: 'GET',
      url: `/trpc/hello.greet?input=${input}`,
      cookies: th.SIGNED_IN,
    });

    expect(th.resultData(res)).toMatchObject({ authenticated: true });
  });
});

describe('auth.logout', () => {
  it('ends that session and tells the browser to drop the cookie', async () => {
    const other = await th.login(app);

    const res = await app.inject({
      method: 'POST',
      url: '/trpc/auth.logout',
      payload: {},
      cookies: th.SIGNED_IN,
    });
    const signedOut = await th.whoAmI(app, th.SIGNED_IN);
    const stillIn = await th.whoAmI(app, { [SESSION_COOKIE]: 'test-session-2' });

    expect(other.statusCode).toBe(200);
    expect(res.statusCode).toBe(200);
    // An expiry in the past is how a server removes a cookie.
    expect(res.cookies).toMatchObject([{ name: SESSION_COOKIE, value: '', expires: new Date(0) }]);
    expect(signedOut).toBeNull();
    expect(stillIn).toEqual(ADA);
  });

  it('succeeds when nobody is signed in', async () => {
    const res = await app.inject({ method: 'POST', url: '/trpc/auth.logout', payload: {} });

    expect(res.statusCode).toBe(200);
  });
});

// `inject` cannot make an HTTPS request, so this calls the context with a made-up one.
describe('the session cookie', () => {
  it.each([
    ['https', true],
    ['http', false],
  ])('over %s is marked secure: %s', async (protocol, secure) => {
    const setCookie = vi.fn();
    const request = {
      req: { cookies: {}, protocol },
      res: { setCookie },
    } as unknown as CreateFastifyContextOptions;
    const context = await makeCreateContext(th.makeContext())(request);

    context.sessionCookie.set(SessionTokenSchema.parse('a-token'), '2026-02-01T03:04:05.000Z');

    expect(setCookie).toHaveBeenCalledWith(
      SESSION_COOKIE,
      'a-token',
      expect.objectContaining({ secure }),
    );
  });
});
