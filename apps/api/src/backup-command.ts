import { mkdir } from 'node:fs/promises';
import { join, parse } from 'node:path';
import { backupDatabase } from '@personalkanban/db';

/** Saves a copy of the database in a `backups` folder beside it, and returns the copy's path. */
export async function runBackup(databaseFile: string, now: Date): Promise<string> {
  const { dir, name } = parse(databaseFile);
  const folder = join(dir, 'backups');
  await mkdir(folder, { recursive: true });

  // Colons are not allowed in a Windows file name.
  const copy = join(folder, `${name}-${now.toISOString().replaceAll(':', '-')}.db`);
  await backupDatabase(databaseFile, copy);
  return copy;
}
