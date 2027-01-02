import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { createAppServices, type AppServices } from '../src/composition';
import { buildServer } from '../src/server';
import * as th from './test-fixtures';

const WRONG = { ...th.TEST_CREDENTIALS, password: 'not the password' };

describe.each(['/trpc/auth.login', '/api/auth/login'])(
  'the pause after failed sign-ins: %s',
  (url) => {
    let app: FastifyInstance;
    let services: AppServices;

    async function start(trustProxy: boolean): Promise<void> {
      services = await createAppServices(':memory:');
      await services.auth.setPassword(th.TEST_CREDENTIALS);
      app = await buildServer({ logLevel: 'silent', services, trustProxy });
    }

    afterEach(async () => {
      await app.close();
      await services.close();
    });

    async function signIn(payload: object, from: string, forwarded?: string): Promise<number> {
      const res = await app.inject({
        method: 'POST',
        url,
        payload,
        remoteAddress: from,
        headers: forwarded === undefined ? {} : { 'x-forwarded-for': forwarded },
      });
      return res.statusCode;
    }

    async function failFiveTimes(from: string, forwarded: (n: number) => string | undefined) {
      for (let n = 0; n < 5; n++) {
        await signIn(WRONG, from, forwarded(n));
      }
    }

    it('pauses the address that failed and no other', async () => {
      await start(false);
      await failFiveTimes('192.0.2.1', () => undefined);

      expect(await signIn(th.TEST_CREDENTIALS, '192.0.2.1')).toBe(429);
      expect(await signIn(th.TEST_CREDENTIALS, '192.0.2.2')).toBe(200);
    });

    it.each([false, true])(
      'is not dodged by a made-up X-Forwarded-For, with trustProxy %s',
      async (trustProxy) => {
        await start(trustProxy);
        // Behind a proxy, the caller's own header comes first and the proxy appends the real address.
        const forwarded = (n: number) =>
          trustProxy ? `198.51.100.${String(n)}, 192.0.2.1` : `198.51.100.${String(n)}`;
        const proxyOrCaller = trustProxy ? '127.0.0.1' : '192.0.2.1';
        await failFiveTimes(proxyOrCaller, forwarded);

        expect(await signIn(th.TEST_CREDENTIALS, proxyOrCaller, forwarded(99))).toBe(429);
      },
    );
  },
);
