import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { databaseFile, loadEnv } from '../src/env';

const REPOSITORY_ROOT = fileURLToPath(new URL('../../..', import.meta.url));

describe('loadEnv', () => {
  it('has a default for everything', () => {
    const env = loadEnv({});

    expect(env).toStrictEqual({
      HOST: '127.0.0.1',
      PORT: 3000,
      LOG_LEVEL: 'info',
      DATABASE_URL: 'file:./dev.db',
    });
  });

  it('keeps the DATABASE_URL it is given', () => {
    const env = loadEnv({ DATABASE_URL: 'file:./other.db' });

    expect(env.DATABASE_URL).toBe('file:./other.db');
  });

  it.each(['', 'file:', 'dev.db', './file:dev.db', 'postgres://localhost/kanban'])(
    'refuses "%s" as a DATABASE_URL',
    (url) => {
      const loading = () => loadEnv({ DATABASE_URL: url });

      expect(loading).toThrow(/DATABASE_URL must be/);
    },
  );
});

describe('databaseFile', () => {
  // Vitest runs from `apps/api`, so a path resolved from the working directory would fail these.
  it.each([
    ['file:./dev.db', join(REPOSITORY_ROOT, 'dev.db')],
    ['file:dev.db', join(REPOSITORY_ROOT, 'dev.db')],
    ['file:data/kanban.db', join(REPOSITORY_ROOT, 'data', 'kanban.db')],
  ])('takes %s from the repository root', (url, expected) => {
    const file = databaseFile(url);

    expect(file).toBe(expected);
  });

  it('leaves an absolute path alone', () => {
    const absolute = join(tmpdir(), 'kanban.db');

    const file = databaseFile(`file:${absolute}`);

    expect(file).toBe(absolute);
  });
});
