import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Pool } from 'pg';

interface SetupDependencies {
  databaseExists(): Promise<boolean>;
  createDatabase(): Promise<void>;
  applyMigrations(): Promise<void>;
  logError(message: string): void;
}

export function parseDatabaseUrl(databaseUrl: string): { target: URL; databaseName: string } {
  let target: URL;
  try {
    target = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL.');
  }
  if (target.protocol !== 'postgres:' && target.protocol !== 'postgresql:') {
    throw new Error('DATABASE_URL must be a PostgreSQL connection URL.');
  }

  let databaseName: string;
  try {
    databaseName = decodeURIComponent(target.pathname.replace(/^\//, ''));
  } catch {
    throw new Error('DATABASE_URL must include a valid database name.');
  }
  if (!databaseName) throw new Error('DATABASE_URL must include a database name.');
  return { target, databaseName };
}

export async function setupDatabase(dependencies: SetupDependencies): Promise<boolean> {
  try {
    if (!await dependencies.databaseExists()) {
      try {
        await dependencies.createDatabase();
      } catch (error) {
        if ((error as { code?: string }).code !== '42P04') throw error;
      }
    }
  } catch {
    dependencies.logError('Unable to create or inspect the application database.');
    return false;
  }

  try {
    await dependencies.applyMigrations();
    return true;
  } catch {
    dependencies.logError('Unable to apply the event database migration.');
    return false;
  }
}

async function runSetup() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL must be set before database setup.');

  const { target, databaseName } = parseDatabaseUrl(databaseUrl);

  const adminUrl = new URL(target);
  adminUrl.pathname = '/postgres';
  const adminPool = new Pool({ connectionString: adminUrl.toString() });
  const identifier = `"${databaseName.replaceAll('"', '""')}"`;
  let databaseReady = false;
  try {
    databaseReady = await setupDatabase({
      async databaseExists() {
        const existing = await adminPool.query<{ exists: boolean }>('SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = $1) AS exists', [databaseName]);
        return Boolean(existing.rows[0]?.exists);
      },
      async createDatabase() { await adminPool.query(`CREATE DATABASE ${identifier}`); },
      async applyMigrations() {
        const pool = new Pool({ connectionString: databaseUrl });
        try {
          const migrationDirectory = resolve(dirname(fileURLToPath(import.meta.url)), 'migrations');
          for (const migration of ['001_events.sql', '002_event_details.sql']) {
            await pool.query(await readFile(resolve(migrationDirectory, migration), 'utf8'));
          }
        } finally {
          await pool.end();
        }
      },
      logError: message => console.error(message)
    });
  } finally {
    await adminPool.end();
  }
  if (databaseReady) console.log('Event database is ready.');
  else process.exitCode = 1;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  await runSetup();
}
