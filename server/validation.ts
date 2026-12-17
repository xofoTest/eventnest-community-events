import type { EventInput } from './events.js';

export type ValidationResult = { value: EventInput } | { error: string };

const MAX_POSTGRES_INTEGER = 2_147_483_647;

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function validateEvent(body: unknown): ValidationResult {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Provide event details.' };
  }
  const input = body as Record<string, unknown>;
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  const eventDate = typeof input.eventDate === 'string' ? input.eventDate : '';
  const startTime = typeof input.startTime === 'string' ? input.startTime : '';
  const venue = typeof input.venue === 'string' ? input.venue.trim() : '';
  const host = typeof input.host === 'string' ? input.host.trim() : '';
  const duration = typeof input.duration === 'string' ? input.duration.trim() : '';
  const venueAddress = typeof input.venueAddress === 'string' ? input.venueAddress.trim() : '';
  const directions = typeof input.directions === 'string' ? input.directions.trim() : '';
  const capacityText = typeof input.capacity === 'number' ? String(input.capacity) : input.capacity;
  const capacity = typeof capacityText === 'string' && /^\d+$/.test(capacityText) ? Number(capacityText) : NaN;

  if (!title) return { error: 'Event title is required.' };
  if (title.length > 100) return { error: 'Event title must be 100 characters or fewer.' };
  if (!validDate(eventDate)) return { error: 'A valid event date is required.' };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) return { error: 'A valid start time is required.' };
  if (!venue) return { error: 'Venue is required.' };
  if (venue.length > 160) return { error: 'Venue must be 160 characters or fewer.' };
  if (host.length > 160) return { error: 'Host must be 160 characters or fewer.' };
  if (duration.length > 100) return { error: 'Duration must be 100 characters or fewer.' };
  if (venueAddress.length > 240) return { error: 'Venue address must be 240 characters or fewer.' };
  if (directions.length > 5000) return { error: 'Directions must be 5000 characters or fewer.' };
  if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > MAX_POSTGRES_INTEGER) {
    return { error: 'Capacity must be a positive whole number.' };
  }
  return { value: { title, description, eventDate, startTime, venue, host, duration, venueAddress, directions, capacity } };
}
