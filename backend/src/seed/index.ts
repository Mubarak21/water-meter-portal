import { loadConfig } from '../config';
import { createPool } from '../db';
import { seedDatabase } from './seed';

async function main() {
  const config = loadConfig();
  const pool = createPool(config.DATABASE_URL);
  try {
    if (process.argv.includes('--if-empty')) {
      const { rows } = await pool.query('SELECT COUNT(*) AS count FROM meters');
      if (rows[0].count > 0) {
        console.log('Seed skipped: the database already has meters.');
        return;
      }
    } else if (process.env.NODE_ENV === 'production') {
      throw new Error('Refusing to wipe data in production. Use --if-empty to seed only an empty database.');
    }
    const result = await seedDatabase(pool, config);
    console.log(`Seeded ${result.meters} meters, ${result.readings} readings, ${result.topups} top-ups.`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});