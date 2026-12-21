import { describe, expect, it, vi } from 'vitest';
import type { Pool } from 'pg';
import { createEventRepository } from './events.js';

const databaseRow = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  title: 'Garden gathering',
  description: 'Bring seeds.',
  event_date: '2027-05-18',
  start_time: '10:00:00',
  venue: 'Maple Garden',
  capacity: 24
};

function fakePool(rows: object[] = [databaseRow]) {
  const query = vi.fn().mockResolvedValue({ rows, rowCount: rows.length });
  const client = { query: vi.fn().mockResolvedValue({ rows: [] }), release: vi.fn() };
  return { pool: { query, connect: vi.fn().mockResolvedValue(client) } as unknown as Pool, query };
}

describe('PostgreSQL event repository', () => {
  it('stores the supplied event values and maps returned database fields', async () => {
    const { pool, query } = fakePool();
    const repository = createEventRepository(pool);
    const event = await repository.create({
      title: 'Garden gathering', description: 'Bring seeds.', eventDate: '2027-05-18',
      startTime: '10:00', venue: 'Maple Garden', capacity: 24
    });
    expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO events'), [
      'Garden gathering', 'Bring seeds.', '2027-05-18', '10:00', 'Maple Garden', 24
    ]);
    expect(event).toEqual({
      id: databaseRow.id, title: databaseRow.title, description: databaseRow.description,
      eventDate: '2027-05-18', startTime: '10:00', venue: 'Maple Garden', capacity: 24,
      registeredCount: 0, remainingCapacity: 24
    });
  });

  it('lists in event order and updates under an event lock', async () => {
    const { pool, query } = fakePool([databaseRow]);
    const updateCalls: unknown[][] = [];
    const client = {
      query: vi.fn(async (...args: unknown[]) => {
        updateCalls.push(args);
        if (String(args[0]).includes('SELECT id FROM events')) return { rows: [{ id: databaseRow.id }] };
        if (String(args[0]).startsWith('UPDATE events')) return { rows: [databaseRow] };
        if (String(args[0]).includes('count(*)')) return { rows: [{ count: 0 }] };
        return { rows: [] };
      }),
      release: vi.fn()
    };
    vi.mocked(pool.connect).mockResolvedValue(client as never);
    const repository = createEventRepository(pool);
    expect(await repository.list()).toHaveLength(1);
    expect(query.mock.calls[0][0]).toContain('ORDER BY event_date, start_time, title');
    const changed = await repository.update(databaseRow.id, {
      title: 'Updated gathering', description: '', eventDate: '2027-05-19',
      startTime: '11:30', venue: 'Riverside', capacity: 12
    });
    expect(updateCalls[1]).toEqual(['SELECT id FROM events WHERE id = $1 FOR UPDATE', [databaseRow.id]]);
    expect(updateCalls[3]).toEqual([
      expect.stringContaining('UPDATE events SET'),
      [databaseRow.id, 'Updated gathering', '', '2027-05-19', '11:30', 'Riverside', 12]
    ]);
    expect(changed?.eventDate).toBe('2027-05-18');
  });

  it('locks an event while persisting registration and returns updated availability', async () => {
    const responses = [
      { rows: [], rowCount: null },
      { rows: [{ capacity: 1 }], rowCount: 1 },
      { rows: [], rowCount: 0 },
      { rows: [{ count: 0 }], rowCount: 1 },
      { rows: [], rowCount: 1 },
      { rows: [{ ...databaseRow, capacity: 1, registration_count: 1, remaining_capacity: 0 }], rowCount: 1 },
      { rows: [], rowCount: null }
    ];
    const query = vi.fn(async () => responses.shift());
    const release = vi.fn();
    const pool = { connect: vi.fn().mockResolvedValue({ query, release }) } as unknown as Pool;
    const repository = createEventRepository(pool);

    const result = await repository.register(databaseRow.id, { name: 'Alex Morgan', email: 'alex@example.com' });
    expect(query).toHaveBeenNthCalledWith(2, expect.stringContaining('FOR UPDATE'), [databaseRow.id]);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO registrations'), [databaseRow.id, 'Alex Morgan', 'alex@example.com']);
    expect(result).toMatchObject({ event: { registeredCount: 1, remainingCapacity: 0 } });
    expect(query).toHaveBeenLastCalledWith('COMMIT');
    expect(release).toHaveBeenCalledOnce();
  });

  it('rejects event capacity below the registered attendee count', async () => {
    const { pool } = fakePool();
    const client = {
      query: vi.fn(async (sql: string) => {
        if (sql.includes('SELECT id FROM events')) return { rows: [{ id: databaseRow.id }] };
        if (sql.includes('count(*)')) return { rows: [{ count: 2 }] };
        return { rows: [] };
      }),
      release: vi.fn()
    };
    vi.mocked(pool.connect).mockResolvedValue(client as never);
    const repository = createEventRepository(pool);
    await expect(repository.update(databaseRow.id, {
      title: 'Garden gathering', description: '', eventDate: '2027-05-19',
      startTime: '11:30', venue: 'Riverside', capacity: 1
    })).rejects.toThrow(/capacity cannot be lower/i);
    expect(client.query).not.toHaveBeenCalledWith(expect.stringContaining('UPDATE events'), expect.anything());
  });

  it('returns missing records accurately for update and delete', async () => {
    const { pool, query } = fakePool([]);
    const repository = createEventRepository(pool);
    expect(await repository.get(databaseRow.id)).toBeNull();
    expect(await repository.update(databaseRow.id, {
      title: 'Gone', description: '', eventDate: '2027-05-19', startTime: '11:30', venue: 'Here', capacity: 1
    })).toBeNull();
    expect(await repository.remove(databaseRow.id)).toBe(false);
    expect(query).toHaveBeenCalledTimes(2);
  });
});
