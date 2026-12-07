import { runner } from 'node-pg-migrate';
import { Client } from 'pg';
import { adminDatabaseUrl, testDatabaseName, testDatabaseUrl } from './testDb';

// Runs once before all tests: create the test database if needed, then apply every migration.
export default async function setup() {
  const admin = new Client({ connectionString: adminDatabaseUrl() });
  await admin.connect();
  const found = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [testDatabaseName()]);
  if (found.rowCount === 0) {
    await admin.query(`CREATE DATABASE "${testDatabaseName()}"`);
  }
  await admin.end();

  await runner({
    databaseUrl: testDatabaseUrl(),
    dir: 'migrations',
    direction: 'up',
    migrationsTable: 'pgmigrations',
    log: () => {},
  });
}