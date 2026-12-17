import type { Pool } from 'pg';

export interface EventInput {
  title: string;
  description: string;
  eventDate: string;
  startTime: string;
  venue: string;
  host: string;
  duration: string;
  venueAddress: string;
  directions: string;
  capacity: number;
}

export interface EventRecord extends EventInput {
  id: string;
  confirmedAttendees: number;
  availableCapacity: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface EventRepository {
  list(): Promise<EventRecord[]>;
  listUpcoming(): Promise<EventRecord[]>;
  get(id: string): Promise<EventRecord | null>;
  create(event: EventInput): Promise<EventRecord>;
  update(id: string, event: EventInput): Promise<EventRecord | null>;
  remove(id: string): Promise<boolean>;
}

type DbEvent = {
  id: string;
  title: string;
  description: string;
  event_date: string;
  start_time: string;
  venue: string;
  host: string;
  duration: string;
  venue_address: string;
  directions: string;
  capacity: number;
  confirmed_attendees: number;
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
    host: row.host,
    duration: row.duration,
    venueAddress: row.venue_address,
    directions: row.directions,
    capacity: row.capacity,
    confirmedAttendees: row.confirmed_attendees,
    availableCapacity: Math.max(0, row.capacity - row.confirmed_attendees),
    ...(row.created_at ? { createdAt: row.created_at.toISOString() } : {}),
    ...(row.updated_at ? { updatedAt: row.updated_at.toISOString() } : {})
  };
}

const columns = 'id, title, description, event_date, start_time, venue, host, duration, venue_address, directions, capacity, confirmed_attendees, created_at, updated_at';

export function createEventRepository(pool: Pool): EventRepository {
  return {
    async list() {
      const result = await pool.query<DbEvent>(`SELECT ${columns} FROM events ORDER BY event_date, start_time, title`);
      return result.rows.map(mapEvent);
    },
    async listUpcoming() {
      const result = await pool.query<DbEvent>(`SELECT ${columns} FROM events WHERE event_date >= CURRENT_DATE ORDER BY event_date, start_time, title`);
      return result.rows.map(mapEvent);
    },
    async get(id) {
      const result = await pool.query<DbEvent>(`SELECT ${columns} FROM events WHERE id = $1`, [id]);
      return result.rows[0] ? mapEvent(result.rows[0]) : null;
    },
    async create(event) {
      const result = await pool.query<DbEvent>(
        `INSERT INTO events (title, description, event_date, start_time, venue, host, duration, venue_address, directions, capacity)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING ${columns}`,
        [event.title, event.description, event.eventDate, event.startTime, event.venue, event.host, event.duration, event.venueAddress, event.directions, event.capacity]
      );
      return mapEvent(result.rows[0]);
    },
    async update(id, event) {
      const result = await pool.query<DbEvent>(
        `UPDATE events SET title = $2, description = $3, event_date = $4, start_time = $5,
         venue = $6, host = $7, duration = $8, venue_address = $9, directions = $10,
         capacity = $11, updated_at = now() WHERE id = $1 RETURNING ${columns}`,
        [id, event.title, event.description, event.eventDate, event.startTime, event.venue, event.host, event.duration, event.venueAddress, event.directions, event.capacity]
      );
      return result.rows[0] ? mapEvent(result.rows[0]) : null;
    },
    async remove(id) {
      const result = await pool.query(`DELETE FROM events WHERE id = $1`, [id]);
      return (result.rowCount ?? 0) > 0;
    }
  };
}
