import { databaseFile, loadEnv, webDirectory } from './env';
import { buildServer } from './server';
import { closeOnSignal } from '@kw1/tools-ts/server';

const env = loadEnv();
const file = databaseFile(env.DATABASE_URL);
const web = webDirectory(env.WEB_DIR);
const app = await buildServer({
  logLevel: env.LOG_LEVEL,
  databaseFile: file,
  trustProxy: env.TRUST_PROXY,
  ...(web === undefined ? {} : { webDirectory: web }),
});
closeOnSignal(app);
app.log.info({ databaseFile: file }, 'Work items are stored in SQLite');
await app.listen({ host: env.HOST, port: env.PORT });
