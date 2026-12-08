import type { AuthService } from '@personalkanban/core';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as th from './test-fixtures';

describe('REST API', () => {
  let app: FastifyInstance;
  let auth: AuthService;

  beforeEach(async () => {
    ({ app, auth } = await th.makeTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  function get(url: string, cookies: Record<string, string> = {}) {
    return app.inject({ method: 'GET', url, cookies });
  }

  it('describes itself without a session, saying the session is a cookie', async () => {
    const res = await get('/api/docs/json');

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      openapi: '3.1.0',
      components: {
        securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'pk_session' } },
      },
      security: [{ session: [] }],
      // Signing in cannot need a session.
      paths: { '/api/auth/login': { post: { security: [] } } },
    });
  });

  // The page links to its files, and at an address without a final slash the links are easy to get wrong.
  it.each(['/api/docs', '/api/docs/'])('serves a docs page at %s whose files load', async (url) => {
    const page = await get(url);
    const links = [...page.body.matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1] ?? '');
    const statuses = await Promise.all(
      links.map(
        async (link) => (await get(new URL(link, `http://host${url}`).pathname)).statusCode,
      ),
    );

    expect(page.statusCode).toBe(200);
    expect(links.length).toBeGreaterThan(0);
    expect(statuses).toEqual(links.map(() => 200));
  });

  it('answers an unknown route with 404 and a message', async () => {
    const res = await get('/api/nothing');

    expect(res.statusCode).toBe(404);
    expect(res.json()).toStrictEqual({ message: 'No route for GET /api/nothing' });
  });

  it('keeps the details of an unexpected failure to itself', async () => {
    vi.spyOn(auth, 'authenticate').mockRejectedValue(new Error('the database is on fire'));

    const res = await get('/api/auth/me', th.SIGNED_IN);

    expect(res.statusCode).toBe(500);
    expect(res.json()).toStrictEqual({ message: 'Something went wrong' });
  });
});
