import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runBackup } from '../src/backup-command';
import { createAppServices } from '../src/composition';
import * as th from './test-fixtures';

describe('runBackup', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'personalkanban-'));
  });

  afterEach(() => {
    rmSync(directory, { recursive: true, force: true });
  });

  it('saves a dated copy, with the account in it, in a backups folder beside the database', async () => {
    const filename = join(directory, 'kanban.db');
    const live = await createAppServices(filename);
    await live.auth.setPassword(th.TEST_CREDENTIALS);

    const copy = await runBackup(filename, new Date('2026-12-08T21:15:30.500Z'));
    await live.close();
    const restored = await createAppServices(copy);
    const signIn = await restored.auth.login(th.TEST_CREDENTIALS);
    await restored.close();

    expect(copy).toBe(join(directory, 'backups', 'kanban-2026-12-08T21-15-30.500Z.db'));
    expect(signIn.user.username).toBe(th.TEST_CREDENTIALS.username);
  });
});
