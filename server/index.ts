import { existsSync } from 'node:fs';
import { Pool } from 'pg';
import { createApp } from './app.js';
import { createEventRepository } from './events.js';

if (existsSync('.env')) process.loadEnvFile('.env');

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL must be set before starting the API.');
const pool = new Pool({ connectionString: databaseUrl });
const port = Number(process.env.API_PORT ?? 3001);
const app = createApp(createEventRepository(pool));
const server = app.listen(port, () => console.log(`Event API listening on port ${port}`));

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => server.close(async () => {
    await pool.end();
    process.exit(0);
  }));
}
