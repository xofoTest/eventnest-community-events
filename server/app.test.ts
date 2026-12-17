import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';
import type { EventInput, EventRecord, EventRepository } from './events.js';

const validEvent: EventInput = {
  title: 'Community garden day',
  description: 'Bring seeds to share.',
  eventDate: '2027-05-18',
  startTime: '10:00',
  venue: 'Maple Community Garden',
  host: 'Garden neighbors',
  duration: '2 hours',
  venueAddress: '42 Maple Avenue',
  directions: 'Meet by the west gate.',
  capacity: 24
};
const eventId = '550e8400-e29b-41d4-a716-446655440000';

function createMemoryRepository(): EventRepository {
  const records = new Map<string, EventRecord>();
  const createRecord = (input: EventInput, id = eventId): EventRecord => ({
    ...input, id, confirmedAttendees: 0, availableCapacity: input.capacity
  });
  return {
    async list() { return [...records.values()]; },
    async listUpcoming() { return [...records.values()].filter(record => record.eventDate >= new Date().toISOString().slice(0, 10)); },
    async get(id) { return records.get(id) ?? null; },
    async create(input) {
      const record = createRecord(input, records.size === 0 ? eventId : '650e8400-e29b-41d4-a716-446655440000');
      records.set(record.id, record);
      return record;
    },
    async update(id, input) {
      if (!records.has(id)) return null;
      const previous = records.get(id)!;
      const record = { ...createRecord(input, id), confirmedAttendees: previous.confirmedAttendees, availableCapacity: Math.max(0, input.capacity - previous.confirmedAttendees) };
      records.set(record.id, record);
      return record;
    },
    async remove(id) { return records.delete(id); }
  };
}

describe('event API', () => {
  it('creates an event and returns it in the organizer list and its detail view', async () => {
    const app = createApp(createMemoryRepository());
    const created = await request(app).post('/api/events').send(validEvent).expect(201);
    expect(created.body).toMatchObject({ ...validEvent, id: eventId, confirmedAttendees: 0, availableCapacity: 24 });
    const list = await request(app).get('/api/events').expect(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].title).toBe(validEvent.title);
    await request(app).get(`/api/events/${eventId}`).expect(200, created.body);
  });

  it('provides an upcoming-only discovery endpoint, including today and capacity details', async () => {
    const repository = createMemoryRepository();
    const app = createApp(repository);
    const todayDate = new Date();
    const today = { ...validEvent, eventDate: todayDate.toISOString().slice(0, 10) };
    todayDate.setUTCDate(todayDate.getUTCDate() - 1);
    const past = { ...validEvent, title: 'Past event', eventDate: todayDate.toISOString().slice(0, 10) };
    await request(app).post('/api/events').send(today).expect(201);
    await request(app).post('/api/events').send(past).expect(201);

    const result = await request(app).get('/api/events/upcoming').expect(200);
    expect(result.body).toHaveLength(1);
    expect(result.body[0]).toMatchObject({
      title: today.title, eventDate: today.eventDate, venue: today.venue,
      confirmedAttendees: 0, capacity: 24, availableCapacity: 24
    });
    expect((await request(app).get('/api/events').expect(200)).body).toHaveLength(2);
  });

  it.each([
    [{ ...validEvent, title: '   ' }, 'Event title is required.'],
    [{ ...validEvent, eventDate: '2027-02-31' }, 'A valid event date is required.'],
    [{ ...validEvent, startTime: '' }, 'A valid start time is required.'],
    [{ ...validEvent, venue: '' }, 'Venue is required.'],
    [{ ...validEvent, capacity: 0 }, 'Capacity must be a positive whole number.'],
    [{ ...validEvent, capacity: 1.5 }, 'Capacity must be a positive whole number.'],
    [{ ...validEvent, capacity: -2 }, 'Capacity must be a positive whole number.'],
    [{ ...validEvent, capacity: 2_147_483_648 }, 'Capacity must be a positive whole number.']
  ])('rejects invalid event data with a useful message', async (body, message) => {
    await request(createApp(createMemoryRepository())).post('/api/events').send(body).expect(400, { message });
  });

  it('updates and deletes an event, and reports missing records', async () => {
    const app = createApp(createMemoryRepository());
    await request(app).post('/api/events').send(validEvent).expect(201);
    const changed = { ...validEvent, title: 'Garden gathering' };
    await request(app).put(`/api/events/${eventId}`).send(changed).expect(200, { ...changed, id: eventId, confirmedAttendees: 0, availableCapacity: 24 });
    await request(app).delete(`/api/events/${eventId}`).expect(204);
    await request(app).delete(`/api/events/${eventId}`).expect(404, { message: 'Event not found.' });
    await request(app).get(`/api/events/${eventId}`).expect(404, { message: 'Event not found.' });
  });

  it('returns a safe error response when persistence fails', async () => {
    const repository = createMemoryRepository();
    vi.spyOn(repository, 'list').mockRejectedValue(new Error('database connection details'));
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await request(createApp(repository)).get('/api/events').expect(500, { message: 'Something went wrong. Please try again.' });
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
