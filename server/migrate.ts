import 'dotenv/config';
import { Pool } from 'pg';
import { applyMigrations } from './migrationRunner.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL must be set before running migrations.');
const pool = new Pool({ connectionString: databaseUrl });
try {
  await applyMigrations(pool);
} finally {
  await pool.end();
}
