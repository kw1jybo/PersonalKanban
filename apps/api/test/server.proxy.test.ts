import { describe, expect, it } from 'vitest';
import { buildServer } from '../src/server';
import * as th from './test-fixtures';

/** Signs in as a proxy would pass the request on, and reports whether the cookie is for HTTPS only. */
async function cookieIsSecure(
  url: string,
  options: { trustProxy: boolean },
  headers: Record<string, string>,
): Promise<boolean> {
  const auth = th.makeTestAuth();
  await auth.setPassword(th.TEST_CREDENTIALS);
  const services = { auth, workItems: th.makeTestService() };
  const app = await buildServer({ logLevel: 'silent', services, ...options });

  const res = await app.inject({ method: 'POST', url, payload: th.TEST_CREDENTIALS, headers });
  await app.close();

  expect(res.statusCode).toBe(200);
  return res.cookies[0]?.secure === true;
}

const HTTPS_AT_THE_PROXY = { 'x-forwarded-proto': 'https' };

describe.each(['/trpc/auth.login', '/api/auth/login'])('behind a proxy: %s', (url) => {
  it.each([
    {
      name: 'a trusted proxy had HTTPS',
      trustProxy: true,
      headers: HTTPS_AT_THE_PROXY,
      secure: true,
    },
    { name: 'a trusted proxy did not', trustProxy: true, headers: {}, secure: false },
    // Anyone can send the header, so it means nothing unless a proxy is expected.
    { name: 'no proxy is trusted', trustProxy: false, headers: HTTPS_AT_THE_PROXY, secure: false },
  ])('marks the cookie Secure: $secure, when $name', async ({ trustProxy, headers, secure }) => {
    const result = await cookieIsSecure(url, { trustProxy }, headers);

    expect(result).toBe(secure);
  });
});
