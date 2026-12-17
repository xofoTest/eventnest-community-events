import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';

if (existsSync('.env')) process.loadEnvFile('.env');

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL must be set before database setup.');

const target = new URL(databaseUrl);
const databaseName = decodeURIComponent(target.pathname.replace(/^\//, ''));
if (!databaseName) throw new Error('DATABASE_URL must include a database name.');

const adminUrl = new URL(target);
adminUrl.pathname = '/postgres';
const adminPool = new Pool({ connectionString: adminUrl.toString() });
try {
  const existing = await adminPool.query<{ exists: boolean }>('SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = $1) AS exists', [databaseName]);
  if (!existing.rows[0]?.exists) {
    const identifier = `"${databaseName.replaceAll('"', '""')}"`;
    try {
      await adminPool.query(`CREATE DATABASE ${identifier}`);
    } catch (error) {
      if ((error as { code?: string }).code !== '42P04') throw error;
    }
  }
} catch {
  console.error('Unable to create or inspect the application database.');
  process.exitCode = 1;
} finally {
  await adminPool.end();
}

if (process.exitCode !== 1) {
  const pool = new Pool({ connectionString: databaseUrl });
  try {
    const migrationPath = resolve(dirname(fileURLToPath(import.meta.url)), 'migrations/001_events.sql');
    await pool.query(await readFile(migrationPath, 'utf8'));
    console.log('Event database is ready.');
  } catch {
    console.error('Unable to apply the event database migration.');
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
