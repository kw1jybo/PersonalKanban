import { databaseFile, loadEnv } from './env';
import { buildServer } from './server';

const env = loadEnv();
const file = databaseFile(env.DATABASE_URL);
const app = await buildServer({ logLevel: env.LOG_LEVEL, databaseFile: file });
app.log.info({ databaseFile: file }, 'Work items are stored in SQLite');
await app.listen({ host: env.HOST, port: env.PORT });
