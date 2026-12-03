import 'dotenv/config';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { openDatabase } from './db/database.ts';
import { modules } from './modules/index.ts';

function main(): void {
  let config;
  try {
    config = loadConfig();
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }

  const db = openDatabase(config.databasePath);
  const app = createApp({ config, db, modules });

  const server = app.express.listen(config.port, () => {
    console.log(`Signpost is running at http://localhost:${config.port}`);
    console.log(config.krdictApiKey ? 'Dictionary: KRDict, then Wiktionary.' : 'Dictionary: Wiktionary (set KRDICT_API_KEY to try KRDict first).');
  });

  const shutdown = () => {
    server.close(() => {
      app.close();
      db.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main();
