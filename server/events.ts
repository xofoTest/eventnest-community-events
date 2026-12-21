import type { Pool } from 'pg';

export interface EventInput {
  title: string;
  description: string;
  eventDate: string;
  startTime: string;
  venue: string;
  capacity: number;
}

export interface EventRecord extends EventInput {
  id: string;
  registeredCount?: number;
  remainingCapacity?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface RegistrationInput {
  name: string;
  email: string;
}

export type RegistrationResult = { event: EventRecord } | { error: 'not_found' | 'duplicate' | 'full' };

export interface EventRepository {
  list(): Promise<EventRecord[]>;
  get(id: string): Promise<EventRecord | null>;
  create(event: EventInput): Promise<EventRecord>;
  update(id: string, event: EventInput): Promise<EventRecord | null>;
  remove(id: string): Promise<boolean>;
  register(id: string, attendee: RegistrationInput): Promise<RegistrationResult>;
}

export class CapacityBelowRegisteredCountError extends Error {
  constructor() {
    super('Event capacity cannot be lower than its registered attendee count.');
    this.name = 'CapacityBelowRegisteredCountError';
  }
}

type DbEvent = {
  id: string;
  title: string;
  description: string;
  event_date: string;
  start_time: string;
  venue: string;
  capacity: number;
  registration_count?: number;
  remaining_capacity?: number;
  created_at?: Date;
  updated_at?: Date;
};

function mapEvent(row: DbEvent): EventRecord {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    eventDate: String(row.event_date).slice(0, 10),
    startTime: String(row.start_time).slice(0, 5),
    venue: row.venue,
    capacity: row.capacity,
    registeredCount: Number(row.registration_count ?? 0),
    remainingCapacity: Number(row.remaining_capacity ?? row.capacity),
    ...(row.created_at ? { createdAt: row.created_at.toISOString() } : {}),
    ...(row.updated_at ? { updatedAt: row.updated_at.toISOString() } : {})
  };
}

const columns = `id, title, description, event_date, start_time, venue, capacity,
  (SELECT count(*)::int FROM registrations r WHERE r.event_id = events.id) AS registration_count,
  capacity - (SELECT count(*)::int FROM registrations r WHERE r.event_id = events.id) AS remaining_capacity,
  created_at, updated_at`;

export function createEventRepository(pool: Pool): EventRepository {
  return {
    async list() {
      const result = await pool.query<DbEvent>(`SELECT ${columns} FROM events ORDER BY event_date, start_time, title`);
      return result.rows.map(mapEvent);
    },
    async get(id) {
      const result = await pool.query<DbEvent>(`SELECT ${columns} FROM events WHERE id = $1`, [id]);
      return result.rows[0] ? mapEvent(result.rows[0]) : null;
    },
    async create(event) {
      const result = await pool.query<DbEvent>(
        `INSERT INTO events (title, description, event_date, start_time, venue, capacity)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${columns}`,
        [event.title, event.description, event.eventDate, event.startTime, event.venue, event.capacity]
      );
      return mapEvent(result.rows[0]);
    },
    async update(id, event) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const existing = await client.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [id]);
        if (!existing.rows[0]) {
          await client.query('ROLLBACK');
          return null;
        }
        const count = await client.query<{ count: number }>(
          'SELECT count(*)::int AS count FROM registrations WHERE event_id = $1', [id]
        );
        if (Number(count.rows[0]?.count ?? 0) > event.capacity) {
          throw new CapacityBelowRegisteredCountError();
        }
        const result = await client.query<DbEvent>(
          `UPDATE events SET title = $2, description = $3, event_date = $4, start_time = $5,
           venue = $6, capacity = $7, updated_at = now() WHERE id = $1 RETURNING ${columns}`,
          [id, event.title, event.description, event.eventDate, event.startTime, event.venue, event.capacity]
        );
        await client.query('COMMIT');
        return result.rows[0] ? mapEvent(result.rows[0]) : null;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
    async remove(id) {
      const result = await pool.query(`DELETE FROM events WHERE id = $1`, [id]);
      return (result.rowCount ?? 0) > 0;
    },
    async register(id, attendee) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const eventResult = await client.query<{ capacity: number }>(
          'SELECT capacity FROM events WHERE id = $1 FOR UPDATE', [id]
        );
        if (!eventResult.rows[0]) {
          await client.query('ROLLBACK');
          return { error: 'not_found' };
        }
        const duplicate = await client.query(
          'SELECT 1 FROM registrations WHERE event_id = $1 AND lower(email) = lower($2)', [id, attendee.email]
        );
        if (duplicate.rowCount) {
          await client.query('ROLLBACK');
          return { error: 'duplicate' };
        }
        const count = await client.query<{ count: number }>(
          'SELECT count(*)::int AS count FROM registrations WHERE event_id = $1', [id]
        );
        if (Number(count.rows[0]?.count ?? 0) >= eventResult.rows[0].capacity) {
          await client.query('ROLLBACK');
          return { error: 'full' };
        }
        await client.query(
          'INSERT INTO registrations (event_id, attendee_name, email) VALUES ($1, $2, $3)',
          [id, attendee.name, attendee.email]
        );
        const updated = await client.query<DbEvent>(`SELECT ${columns} FROM events WHERE id = $1`, [id]);
        await client.query('COMMIT');
        return { event: mapEvent(updated.rows[0]) };
      } catch (error) {
        await client.query('ROLLBACK');
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
          return { error: 'duplicate' };
        }
        throw error;
      } finally {
        client.release();
      }
    }
  };
}
