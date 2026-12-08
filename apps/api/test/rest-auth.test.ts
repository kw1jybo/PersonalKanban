import { LOGIN_PAUSE_MS, MAX_FAILED_LOGINS } from '@personalkanban/core';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SESSION_COOKIE } from '../src/fastify-context';
import * as th from './test-fixtures';

const WRONG_PASSWORD = { ...th.TEST_CREDENTIALS, password: 'not the password' };

describe('REST /api/auth', () => {
  let app: FastifyInstance;
  let setAuthNow: (date: Date) => void;

  beforeEach(async () => {
    ({ app, setAuthNow } = await th.makeTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  function restLogin(payload: object = th.TEST_CREDENTIALS) {
    return app.inject({ method: 'POST', url: '/api/auth/login', payload });
  }

  function restMe(cookies: Record<string, string> = {}) {
    return app.inject({ method: 'GET', url: '/api/auth/me', cookies });
  }

  describe('login', () => {
    it('replies with the user, and puts the token in a cookie only', async () => {
      const res = await restLogin({ username: '  Ada ', password: th.TEST_CREDENTIALS.password });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toStrictEqual({ id: expect.any(String) as string, username: 'ada' });
      expect(res.cookies).toEqual([
        expect.objectContaining({
          name: SESSION_COOKIE,
          value: 'test-session-2',
          path: '/',
          httpOnly: true,
          sameSite: 'Strict',
        }),
      ]);
    });

    it('gives a session that works for REST and for tRPC', async () => {
      const cookies = th.cookiesFrom(await restLogin());

      const rest = await restMe(cookies);
      const trpc = await th.whoAmI(app, cookies);

      expect(rest.json()).toStrictEqual(trpc);
    });

    it('refuses a wrong password without setting a cookie', async () => {
      const res = await restLogin(WRONG_PASSWORD);

      expect(res.statusCode).toBe(401);
      expect(res.json()).toStrictEqual({ message: 'Wrong username or password' });
      expect(res.cookies).toEqual([]);
    });

    // One auth service behind both, so guessing cannot be doubled by using the two APIs.
    it('is paused by failures made through tRPC', async () => {
      for (let i = 0; i < MAX_FAILED_LOGINS; i++) {
        await th.login(app, WRONG_PASSWORD);
      }

      const paused = await restLogin();
      setAuthNow(new Date(th.FIXED_CLOCK_DATE().getTime() + LOGIN_PAUSE_MS));
      const later = await restLogin();

      expect([paused.statusCode, later.statusCode]).toEqual([429, 200]);
    });

    it.each([
      { name: 'an empty body', payload: {}, paths: ['username', 'password'] },
      { name: 'no password', payload: { username: 'ada' }, paths: ['password'] },
      { name: 'a blank username', payload: { username: ' ', password: 'x' }, paths: ['username'] },
    ])('refuses $name with 400, naming the fields', async ({ payload, paths }) => {
      const res = await restLogin(payload);

      expect(res.statusCode).toBe(400);
      expect(res.json()).toStrictEqual({
        message: 'Invalid request',
        issues: paths.map((path) => ({ path, message: expect.any(String) as string })),
      });
    });

    it.each([
      { name: 'JSON that does not parse', type: 'application/json', body: '{', status: 400 },
      { name: 'another content type', type: 'application/xml', body: '<a/>', status: 415 },
    ])('refuses $name with $status and a message', async ({ type, body, status }) => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: { 'content-type': type },
        payload: body,
      });

      expect(res.statusCode).toBe(status);
      expect(res.json()).toStrictEqual({ message: expect.any(String) as string });
    });
  });

  describe('me', () => {
    it('names the signed-in user', async () => {
      const res = await restMe(th.SIGNED_IN);

      expect(res.statusCode).toBe(200);
      expect(res.json()).toStrictEqual({ id: expect.any(String) as string, username: 'ada' });
    });

    it.each([
      { name: 'no cookie', cookies: {} },
      { name: 'an unknown token', cookies: { [SESSION_COOKIE]: 'made-up' } },
    ])('answers 401 with $name', async ({ cookies }) => {
      const res = await restMe(cookies);

      expect(res.statusCode).toBe(401);
      expect(res.json()).toStrictEqual({ message: 'Sign in first' });
    });
  });

  describe('logout', () => {
    function restLogout(cookies: Record<string, string> = {}) {
      return app.inject({ method: 'POST', url: '/api/auth/logout', cookies });
    }

    it('ends the session and clears the cookie', async () => {
      const res = await restLogout(th.SIGNED_IN);
      const after = await restMe(th.SIGNED_IN);

      expect(res.statusCode).toBe(204);
      expect(res.body).toBe('');
      expect(res.cookies).toEqual([expect.objectContaining({ name: SESSION_COOKIE, value: '' })]);
      expect(after.statusCode).toBe(401);
    });

    it('answers 204 when nobody is signed in', async () => {
      const res = await restLogout();

      expect(res.statusCode).toBe(204);
    });
  });
});
