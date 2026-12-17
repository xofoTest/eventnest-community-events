import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';

if (existsSync('.env')) process.loadEnvFile('.env');

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL must be set before running migrations.');
const pool = new Pool({ connectionString: databaseUrl });
try {
  const migrationDirectory = resolve(dirname(fileURLToPath(import.meta.url)), 'migrations');
  for (const migration of ['001_events.sql', '002_event_details.sql']) {
    await pool.query(await readFile(resolve(migrationDirectory, migration), 'utf8'));
  }
  console.log('Event database migration applied.');
} finally {
  await pool.end();
}
