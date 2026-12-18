import { readdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pool } from 'pg';

const migrationsDirectory = resolve(dirname(fileURLToPath(import.meta.url)), 'migrations');

export async function applyMigrations(pool: Pool): Promise<void> {
  const migrations = (await readdir(migrationsDirectory)).filter(file => file.endsWith('.sql')).sort();
  for (const migration of migrations) {
    await pool.query(await readFile(resolve(migrationsDirectory, migration), 'utf8'));
    console.log(`Applied database migration ${migration}.`);
  }
}
