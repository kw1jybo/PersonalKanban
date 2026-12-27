// The `pnpm backup` command: copies the database while the server may be running.
import { runBackup } from '@kw1/tools-ts/server';
import { databaseFile, loadEnv } from './env';

const env = loadEnv();
const file = databaseFile(env.DATABASE_URL);

process.stdout.write(`Database: ${file}\n`);
const copy = await runBackup(file, new Date());
process.stdout.write(`Saved a copy to ${copy}\n`);
