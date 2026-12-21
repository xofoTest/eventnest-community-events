import 'dotenv/config';
import { Pool } from 'pg';
import { applyMigrations } from './migrationRunner.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL must be set before setting up the database.');

const target = new URL(databaseUrl);
const databaseName = decodeURIComponent(target.pathname.replace(/^\//, ''));
if (!databaseName) throw new Error('DATABASE_URL must include a database name.');

const adminUrl = new URL(databaseUrl);
adminUrl.pathname = '/postgres';
const adminPool = new Pool({ connectionString: adminUrl.toString() });
try {
  const existing = await adminPool.query('SELECT 1 FROM pg_database WHERE datname = $1', [databaseName]);
  if (!existing.rowCount) {
    const identifier = `"${databaseName.replaceAll('"', '""')}"`;
    await adminPool.query(`CREATE DATABASE ${identifier}`);
    console.log(`Created database ${databaseName}.`);
  }
} finally {
  await adminPool.end();
}

const pool = new Pool({ connectionString: databaseUrl });
try {
  await applyMigrations(pool);
} finally {
  await pool.end();
}
