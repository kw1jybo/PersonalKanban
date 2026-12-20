import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import * as th from './test-fixtures';

const DescriptionSchema = z.object({
  paths: z.record(z.string(), z.record(z.string(), z.unknown())),
});
const MethodSchema = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

describe('REST API - signed out', () => {
  let app: FastifyInstance;

  beforeEach(async () => {
    ({ app } = await th.makeTestApp());
  });

  afterEach(async () => {
    await app.close();
  });

  // The routes come from the API's own description, so a new one has to be added here, with its answer.
  it('refuses every route except signing in and out', async () => {
    const description = await app.inject({ method: 'GET', url: '/api/docs/json' });
    const { paths } = DescriptionSchema.parse(description.json());

    const statuses: Record<string, number> = {};
    for (const [path, operations] of Object.entries(paths)) {
      for (const name of Object.keys(operations)) {
        const method = MethodSchema.parse(name.toUpperCase());
        const url = path.replace('{id}', 'some-id').replace('{period}', '2026-12');
        const hasBody = method === 'POST' || method === 'PUT' || method === 'PATCH';
        const res = await app.inject(hasBody ? { method, url, payload: {} } : { method, url });
        statuses[`${method} ${path}`] = res.statusCode;
      }
    }

    expect(statuses).toEqual({
      // An empty sign-in is refused for what it lacks, which shows the route is open.
      'POST /api/auth/login': 400,
      'POST /api/auth/logout': 204,
      'GET /api/auth/me': 401,
      'GET /api/board': 401,
      'GET /api/archive': 401,
      'GET /api/items': 401,
      'POST /api/items': 401,
      'PATCH /api/items/{id}': 401,
      'DELETE /api/items/{id}': 401,
      'POST /api/items/{id}/move': 401,
      'POST /api/items/{id}/archive': 401,
      'POST /api/items/{id}/restore': 401,
      'GET /api/categories': 401,
      'POST /api/categories': 401,
      'PATCH /api/categories/{id}': 401,
      'DELETE /api/categories/{id}': 401,
      'GET /api/bills': 401,
      'GET /api/bills/calendar': 401,
      'GET /api/bills/earlier-unpaid': 401,
      'POST /api/bills': 401,
      'PUT /api/bills/{id}': 401,
      'DELETE /api/bills/{id}': 401,
      'PUT /api/bills/{id}/payments/{period}': 401,
      'DELETE /api/bills/{id}/payments/{period}': 401,
    });
  });

  it('stores nothing from a refused create', async () => {
    await app.inject({ method: 'POST', url: '/api/items', payload: { title: 'Sneaky' } });

    await th.expectEmptyBoard(app);
  });
});
