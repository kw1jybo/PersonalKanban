import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/server';

const PAGE = '<!doctype html><title>PersonalKanban</title>';

describe('HTTP server with the built web app', () => {
  let webDirectory: string;
  let app: FastifyInstance;

  // A stand-in for `apps/web/dist`, so the test does not depend on a build.
  beforeAll(async () => {
    webDirectory = await mkdtemp(join(tmpdir(), 'kanban-web-'));
    await mkdir(join(webDirectory, 'assets'));
    await writeFile(join(webDirectory, 'index.html'), PAGE);
    await writeFile(join(webDirectory, 'assets', 'index.js'), 'console.log(1);');
    app = await buildServer({ logLevel: 'silent', webDirectory });
  });

  afterAll(async () => {
    await app.close();
    await rm(webDirectory, { recursive: true });
  });

  function get(url: string) {
    return app.inject({ method: 'GET', url });
  }

  it('serves the page at /', async () => {
    const res = await get('/');

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.body).toBe(PAGE);
  });

  it('serves the files the page asks for', async () => {
    const res = await get('/assets/index.js');

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('javascript');
  });

  it.each(['/health', '/trpc/auth.me', '/api/docs/json', '/api/docs'])(
    'still answers %s',
    async (url) => {
      const res = await get(url);

      expect(res.statusCode).toBe(200);
    },
  );

  it('keeps the REST reply for an unknown API route', async () => {
    const res = await get('/api/nothing');

    expect(res.statusCode).toBe(404);
    expect(res.json()).toStrictEqual({ message: 'No route for GET /api/nothing' });
  });

  it('answers 404 for a file that is not there, even one above the folder', async () => {
    const statuses = [
      (await get('/nothing.js')).statusCode,
      (await get('/..%2Fpackage.json')).statusCode,
    ];

    expect(statuses).toEqual([404, 404]);
  });

  it('refuses to start if the folder has no page', async () => {
    const starting = buildServer({
      logLevel: 'silent',
      webDirectory: join(webDirectory, 'assets'),
    });

    await expect(starting).rejects.toThrow(/index\.html/);
  });
});
