import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createAppServices } from '../src/composition';

const credentials = { username: 'ada', password: 'a long test password' };

describe('createAppServices on a file', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'personalkanban-'));
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  // The real hasher, tokens and SQLite repositories together, as the command and the server use them.
  it('keeps a sign-in working after the database is closed and opened again', async () => {
    const filename = join(directory, 'kanban.db');
    const first = await createAppServices(filename);
    await first.auth.setPassword(credentials);
    const signIn = await first.auth.login(credentials, '127.0.0.1');
    await first.close();

    const second = await createAppServices(filename);
    const user = await second.auth.authenticate(signIn.token);
    await second.close();

    expect(user).toEqual(signIn.user);
    expect(signIn.user.username).toBe('ada');
  });
});
