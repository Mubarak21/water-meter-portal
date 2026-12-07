import { buildApp } from './app';
import { loadConfig } from './config';
import { createPool } from './db';

async function main() {
  const config = loadConfig();
  const pool = createPool(config.DATABASE_URL);
  const app = buildApp({ pool, config, logger: true });

  const shutdown = async () => {
    await app.close();
    await pool.end();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await app.listen({ port: config.PORT, host: '0.0.0.0' });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});