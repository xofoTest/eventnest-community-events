import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import { applyMigrations } from './migrationRunner.js';
import { createEventRepository } from './events.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
describe.skipIf(!databaseUrl)('PostgreSQL registration persistence', () => {
  let admin: Pool;
  let pool: Pool;
  let schema: string;
  let repository: ReturnType<typeof createEventRepository>;

  beforeAll(async () => {
    admin = new Pool({ connectionString: databaseUrl! });
    schema = `eventnest_test_${randomUUID().replaceAll('-', '')}`;
    await admin.query(`CREATE SCHEMA "${schema}"`);
    pool = new Pool({ connectionString: databaseUrl!, options: `-c search_path=${schema}`, max: 6 });
    await applyMigrations(pool);
    repository = createEventRepository(pool);
  });

  afterAll(async () => {
    await pool?.end();
    if (schema) await admin?.query(`DROP SCHEMA "${schema}" CASCADE`);
    await admin?.end();
  });

  async function createEvent(capacity: number) {
    return repository.create({
      title: 'Database integration event', description: '', eventDate: '2030-05-18',
      startTime: '10:00', venue: 'Test venue', capacity
    });
  }

  it('runs migrations and enforces the case-insensitive unique email index in PostgreSQL', async () => {
    const event = await createEvent(3);
    await repository.register(event.id, { name: 'Alex', email: 'alex@example.com' });
    await expect(pool.query(
      'INSERT INTO registrations (event_id, attendee_name, email) VALUES ($1, $2, $3)',
      [event.id, 'Alex Again', 'ALEX@example.com']
    )).rejects.toMatchObject({ code: '23505' });
  });

  it('serializes competing registrations so capacity cannot be exceeded', async () => {
    const event = await createEvent(1);
    const results = await Promise.all([
      repository.register(event.id, { name: 'Alex', email: 'alex@example.com' }),
      repository.register(event.id, { name: 'Sam', email: 'sam@example.com' })
    ]);
    expect(results.filter(result => 'event' in result)).toHaveLength(1);
    expect(results.filter(result => 'error' in result && result.error === 'full')).toHaveLength(1);
    const current = await repository.get(event.id);
    expect(current).toMatchObject({ registeredCount: 1, remainingCapacity: 0 });
  });

  it('rejects capacity below existing registrations without changing the event', async () => {
    const event = await createEvent(2);
    await repository.register(event.id, { name: 'Alex', email: 'alex@example.com' });
    await expect(repository.update(event.id, { ...event, capacity: 0 })).rejects.toThrow(/capacity cannot be lower/i);
    expect(await repository.get(event.id)).toMatchObject({ capacity: 2, registeredCount: 1, remainingCapacity: 1 });
  });
});
