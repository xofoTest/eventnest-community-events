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
  return { pool: { query } as unknown as Pool, query };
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
      eventDate: '2027-05-18', startTime: '10:00', venue: 'Maple Garden', capacity: 24
    });
  });

  it('lists in event order and updates by a parameterized id', async () => {
    const { pool, query } = fakePool([databaseRow]);
    const repository = createEventRepository(pool);
    expect(await repository.list()).toHaveLength(1);
    expect(query.mock.calls[0][0]).toContain('ORDER BY event_date, start_time, title');
    const changed = await repository.update(databaseRow.id, {
      title: 'Updated gathering', description: '', eventDate: '2027-05-19',
      startTime: '11:30', venue: 'Riverside', capacity: 12
    });
    expect(query.mock.calls[1]).toEqual([
      expect.stringContaining('UPDATE events SET'),
      [databaseRow.id, 'Updated gathering', '', '2027-05-19', '11:30', 'Riverside', 12]
    ]);
    expect(changed?.eventDate).toBe('2027-05-18');
  });

  it('returns missing records accurately for update and delete', async () => {
    const { pool, query } = fakePool([]);
    const repository = createEventRepository(pool);
    expect(await repository.get(databaseRow.id)).toBeNull();
    expect(await repository.update(databaseRow.id, {
      title: 'Gone', description: '', eventDate: '2027-05-19', startTime: '11:30', venue: 'Here', capacity: 1
    })).toBeNull();
    expect(await repository.remove(databaseRow.id)).toBe(false);
    expect(query).toHaveBeenCalledTimes(3);
  });
});
