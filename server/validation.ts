import type { EventInput, RegistrationInput } from './events.js';

export type ValidationResult = { value: EventInput } | { error: string };
export type RegistrationValidationResult = { value: RegistrationInput } | { error: string };

const MAX_POSTGRES_INTEGER = 2_147_483_647;
const EMAIL_PATTERN = /^[^\s@]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/;

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function validateRegistration(body: unknown): RegistrationValidationResult {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Provide your name and email address.' };
  const input = body as Record<string, unknown>;
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim() : '';
  if (!name) return { error: 'Your name is required.' };
  if (name.length > 120) return { error: 'Your name must be 120 characters or fewer.' };
  if (!email) return { error: 'Your email address is required.' };
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return { error: 'Enter a valid email address.' };
  }
  return { value: { name, email } };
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
  const capacityText = typeof input.capacity === 'number' ? String(input.capacity) : input.capacity;
  const capacity = typeof capacityText === 'string' && /^\d+$/.test(capacityText) ? Number(capacityText) : NaN;

  if (!title) return { error: 'Event title is required.' };
  if (title.length > 100) return { error: 'Event title must be 100 characters or fewer.' };
  if (!validDate(eventDate)) return { error: 'A valid event date is required.' };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) return { error: 'A valid start time is required.' };
  if (!venue) return { error: 'Venue is required.' };
  if (venue.length > 160) return { error: 'Venue must be 160 characters or fewer.' };
  if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > MAX_POSTGRES_INTEGER) {
    return { error: 'Capacity must be a positive whole number.' };
  }
  return { value: { title, description, eventDate, startTime, venue, capacity } };
}
