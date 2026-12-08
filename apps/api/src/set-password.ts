// The `pnpm set-password` command: creates the account, or changes its username and password.
import { createAppServices } from './composition';
import { databaseFile, loadEnv } from './env';
import { createPrompter } from './prompter';
import { runSetPassword } from './set-password-command';

const env = loadEnv();
const file = databaseFile(env.DATABASE_URL);
const services = await createAppServices(file);
const prompter = createPrompter(process.stdin, process.stdout);

try {
  process.stdout.write(`Database: ${file}\n`);
  const result = await runSetPassword(prompter, services.auth);
  process.stdout.write(`${result.message}\n`);
  process.exitCode = result.ok ? 0 : 1;
} finally {
  prompter.close();
  await services.close();
}
