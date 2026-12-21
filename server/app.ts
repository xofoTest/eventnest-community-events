import express, { type ErrorRequestHandler } from 'express';
import { CapacityBelowRegisteredCountError, type EventRepository } from './events.js';
import { validateEvent, validateRegistration } from './validation.js';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function createApp(repository: EventRepository) {
  const app = express();
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/events', async (_request, response, next) => {
    try {
      response.json(await repository.list());
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/events/:id/registrations', async (request, response, next) => {
    if (!uuidPattern.test(request.params.id)) return response.status(400).json({ message: 'Invalid event id.' });
    const parsed = validateRegistration(request.body);
    if ('error' in parsed) return response.status(400).json({ message: parsed.error });
    try {
      const result = await repository.register(request.params.id, parsed.value);
      if ('error' in result) {
        if (result.error === 'not_found') return response.status(404).json({ message: 'Event not found.' });
        if (result.error === 'duplicate') return response.status(409).json({ message: 'This email is already registered for this event.' });
        return response.status(409).json({ message: 'This event is full and cannot accept more registrations.' });
      }
      response.status(201).json(result.event);
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/events/:id', async (request, response, next) => {
    if (!uuidPattern.test(request.params.id)) return response.status(400).json({ message: 'Invalid event id.' });
    try {
      const event = await repository.get(request.params.id);
      if (!event) return response.status(404).json({ message: 'Event not found.' });
      response.json(event);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/events', async (request, response, next) => {
    const parsed = validateEvent(request.body);
    if ('error' in parsed) return response.status(400).json({ message: parsed.error });
    try {
      response.status(201).json(await repository.create(parsed.value));
    } catch (error) {
      next(error);
    }
  });

  app.put('/api/events/:id', async (request, response, next) => {
    if (!uuidPattern.test(request.params.id)) return response.status(400).json({ message: 'Invalid event id.' });
    const parsed = validateEvent(request.body);
    if ('error' in parsed) return response.status(400).json({ message: parsed.error });
    try {
      const updated = await repository.update(request.params.id, parsed.value);
      if (!updated) return response.status(404).json({ message: 'Event not found.' });
      response.json(updated);
    } catch (error) {
      if (error instanceof CapacityBelowRegisteredCountError) {
        return response.status(409).json({ message: 'Capacity cannot be lower than the number of registered attendees.' });
      }
      next(error);
    }
  });

  app.delete('/api/events/:id', async (request, response, next) => {
    if (!uuidPattern.test(request.params.id)) return response.status(400).json({ message: 'Invalid event id.' });
    try {
      const deleted = await repository.remove(request.params.id);
      if (!deleted) return response.status(404).json({ message: 'Event not found.' });
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  const errors: ErrorRequestHandler = (error, _request, response, next) => {
    void next;
    console.error('Event API request failed:', error);
    response.status(500).json({ message: 'Something went wrong. Please try again.' });
  };
  app.use(errors);
  return app;
}
