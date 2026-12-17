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
  host: 'Maple Neighbors',
  duration: '2 hours',
  venue_address: '24 Maple Street',
  directions: 'Use the west entrance.',
  capacity: 24,
  confirmed_attendees: 6
};

function fakePool(rows: object[] = [databaseRow]) {
  const query = vi.fn().mockResolvedValue({ rows, rowCount: rows.length });
  return { pool: { query } as unknown as Pool, query };
}

const eventInput = {
  title: 'Garden gathering', description: 'Bring seeds.', eventDate: '2027-05-18',
  startTime: '10:00', venue: 'Maple Garden', host: 'Maple Neighbors', duration: '2 hours', venueAddress: '24 Maple Street', directions: 'Use the west entrance.', capacity: 24
};

describe('PostgreSQL event repository', () => {
  it('stores the supplied event values and maps persisted capacity and attendee data', async () => {
    const { pool, query } = fakePool();
    const repository = createEventRepository(pool);
    const event = await repository.create(eventInput);
    expect(query).toHaveBeenCalledWith(expect.stringContaining('INSERT INTO events'), [
      'Garden gathering', 'Bring seeds.', '2027-05-18', '10:00', 'Maple Garden', 'Maple Neighbors', '2 hours', '24 Maple Street', 'Use the west entrance.', 24
    ]);
    expect(event).toEqual({
      id: databaseRow.id, ...eventInput, confirmedAttendees: 6, availableCapacity: 18
    });
  });

  it('lists in event order, filters out past dates for discovery, and preserves counts on event updates', async () => {
    const { pool, query } = fakePool([databaseRow]);
    const repository = createEventRepository(pool);
    expect(await repository.list()).toHaveLength(1);
    expect(query.mock.calls[0][0]).toContain('ORDER BY event_date, start_time, title');
    expect(await repository.listUpcoming()).toHaveLength(1);
    expect(query.mock.calls[1][0]).toContain('WHERE event_date >= CURRENT_DATE');
    expect(query.mock.calls[1][0]).toContain('ORDER BY event_date, start_time, title');
    const changed = await repository.update(databaseRow.id, { ...eventInput, title: 'Updated gathering' });
    expect(query.mock.calls[2]).toEqual([
      expect.stringContaining('UPDATE events SET'),
      [databaseRow.id, 'Updated gathering', 'Bring seeds.', '2027-05-18', '10:00', 'Maple Garden', 'Maple Neighbors', '2 hours', '24 Maple Street', 'Use the west entrance.', 24]
    ]);
    expect(query.mock.calls[2][0]).not.toContain('confirmed_attendees =');
    expect(changed?.confirmedAttendees).toBe(6);
    expect(changed?.availableCapacity).toBe(18);
  });

  it('clamps available capacity to zero when confirmed attendance meets or exceeds capacity', async () => {
    const { pool } = fakePool([{ ...databaseRow, capacity: 6 }]);
    const event = await createEventRepository(pool).get(databaseRow.id);
    expect(event?.availableCapacity).toBe(0);
  });

  it('returns missing records accurately for update and delete', async () => {
    const { pool, query } = fakePool([]);
    const repository = createEventRepository(pool);
    expect(await repository.get(databaseRow.id)).toBeNull();
    expect(await repository.update(databaseRow.id, { ...eventInput, title: 'Gone' })).toBeNull();
    expect(await repository.remove(databaseRow.id)).toBe(false);
    expect(query).toHaveBeenCalledTimes(3);
  });
});
