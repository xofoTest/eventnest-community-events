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
  capacity: 24
};

function createMemoryRepository(): EventRepository {
  const records = new Map<string, EventRecord>();
  const attendees = new Map<string, Set<string>>();
  return {
    async list() { return [...records.values()]; },
    async get(id) { return records.get(id) ?? null; },
    async create(input) {
      const record = { ...input, id: '550e8400-e29b-41d4-a716-446655440000' };
      records.set(record.id, record);
      return record;
    },
    async update(id, input) {
      if (!records.has(id)) return null;
      const record = { ...input, id };
      records.set(id, record);
      return record;
    },
    async remove(id) { attendees.delete(id); return records.delete(id); },
    async register(id, attendee) {
      const event = records.get(id);
      if (!event) return { error: 'not_found' as const };
      const emails = attendees.get(id) ?? new Set<string>();
      const emailKey = attendee.email.toLowerCase();
      if (emails.has(emailKey)) return { error: 'duplicate' as const };
      if (emails.size >= event.capacity) return { error: 'full' as const };
      emails.add(emailKey);
      attendees.set(id, emails);
      return { event: { ...event, registeredCount: emails.size, remainingCapacity: event.capacity - emails.size } };
    }
  };
}

const eventId = '550e8400-e29b-41d4-a716-446655440000';

describe('event API', () => {
  it('creates an event and returns it in the organizer list', async () => {
    const app = createApp(createMemoryRepository());
    const created = await request(app).post('/api/events').send(validEvent).expect(201);
    expect(created.body).toMatchObject({ ...validEvent, id: eventId });
    const list = await request(app).get('/api/events').expect(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].title).toBe(validEvent.title);
    await request(app).get(`/api/events/${eventId}`).expect(200, created.body);
  });

  it('validates registrations, prevents duplicate emails, enforces capacity, and returns updated availability', async () => {
    const app = createApp(createMemoryRepository());
    const capacityOne = { ...validEvent, capacity: 1 };
    await request(app).post('/api/events').send(capacityOne).expect(201);

    await request(app).post(`/api/events/${eventId}/registrations`).send({ name: ' ', email: 'alex@example.com' })
      .expect(400, { message: 'Your name is required.' });
    await request(app).post(`/api/events/${eventId}/registrations`).send({ name: 'Alex', email: 'not-an-email' })
      .expect(400, { message: 'Enter a valid email address.' });
    await request(app).post(`/api/events/${eventId}/registrations`).send({ name: 'Alex', email: 'alex@domain..com' })
      .expect(400, { message: 'Enter a valid email address.' });

    const registered = await request(app).post(`/api/events/${eventId}/registrations`)
      .send({ name: ' Alex Morgan ', email: 'Alex@example.com ' }).expect(201);
    expect(registered.body).toMatchObject({ registeredCount: 1, remainingCapacity: 0 });
    await request(app).post(`/api/events/${eventId}/registrations`).send({ name: 'Alex M', email: 'alex@EXAMPLE.com' })
      .expect(409, { message: 'This email is already registered for this event.' });
    await request(app).post(`/api/events/${eventId}/registrations`).send({ name: 'Sam', email: 'sam@example.com' })
      .expect(409, { message: 'This event is full and cannot accept more registrations.' });
    await request(app).post('/api/events/invalid/registrations').send({ name: 'Alex', email: 'alex@example.com' }).expect(400);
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
    await request(app).put(`/api/events/${eventId}`).send(changed).expect(200, { ...changed, id: eventId });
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
