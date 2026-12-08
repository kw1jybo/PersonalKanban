import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const FILE_PREFIX = 'file:';
const REPOSITORY_ROOT = fileURLToPath(new URL('../../..', import.meta.url));

const EnvSchema = z.object({
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(0).max(65535).default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z
    .string()
    .regex(/^file:./, 'DATABASE_URL must be "file:" followed by a path, such as file:./dev.db')
    .default('file:./dev.db'),
  // The built web app to serve, such as apps/web/dist. Empty: serve the API only, as in development.
  WEB_DIR: z.string().default(''),
  // "true" when a proxy in front sets X-Forwarded-Proto, so that HTTPS is recognised.
  TRUST_PROXY: z.stringbool().default(false),
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  return EnvSchema.parse(source);
}

/**
 * The file a `DATABASE_URL` names. A relative path is taken from the repository root, where `.env` lives,
 * so it does not depend on the folder the server was started from.
 */
export function databaseFile(databaseUrl: Env['DATABASE_URL']): string {
  return resolve(REPOSITORY_ROOT, databaseUrl.slice(FILE_PREFIX.length));
}

/** The folder `WEB_DIR` names, from the repository root like the database, or `undefined` if it is empty. */
export function webDirectory(dir: Env['WEB_DIR']): string | undefined {
  return dir === '' ? undefined : resolve(REPOSITORY_ROOT, dir);
}
