import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './main';
import type { EventItem } from './api';

const sample: EventItem = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  title: 'Community garden day',
  description: 'Bring seeds to share.',
  eventDate: '2027-05-18',
  startTime: '10:00',
  venue: 'Maple Community Garden',
  host: 'Maple Garden Neighbors',
  duration: '2 hours',
  venueAddress: '42 Maple Avenue, Brookside',
  directions: 'Look for the green gate by the west entrance.',
  capacity: 24,
  confirmedAttendees: 6,
  availableCapacity: 18
};

function jsonResponse(body: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

function useFormPage() {
  window.history.replaceState({}, '', '/event-form.html?mode=create');
  return render(<App />);
}

beforeEach(() => {
  window.history.replaceState({}, '', '/');
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('organizer event screens', () => {
  it('shows required-field validation and rejects fractional attendee capacity before saving', async () => {
    useFormPage();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /create event/i }));
    expect(await screen.findByText('Event title is required.')).toBeInTheDocument();
    expect(screen.getByText('Check the required fields and correct any invalid values.')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event title/i), 'Garden meetup');
    await user.type(screen.getByLabelText(/event date/i), '2027-05-18');
    await user.type(screen.getByLabelText(/start time/i), '10:00');
    await user.type(screen.getByLabelText(/^venue/i), 'Maple Garden');
    fireEvent.change(screen.getByLabelText(/maximum attendees/i), { target: { value: '2.5' } });
    await user.click(screen.getByRole('button', { name: /create event/i }));
    expect(screen.getByText('Enter a whole number greater than zero.', { selector: '.field-error' })).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('creates a valid event and displays success feedback', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(sample, 201));
    useFormPage();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/event title/i), sample.title);
    await user.type(screen.getByLabelText(/description/i), sample.description);
    await user.type(screen.getByLabelText(/event date/i), sample.eventDate);
    await user.type(screen.getByLabelText(/start time/i), sample.startTime);
    await user.type(screen.getByLabelText(/^venue/i), sample.venue);
    await user.type(screen.getByLabelText(/maximum attendees/i), String(sample.capacity));
    await user.click(screen.getByRole('button', { name: /create event/i }));
    expect(await screen.findByRole('status')).toHaveTextContent('Event created.');
    expect(fetch).toHaveBeenCalledWith('/api/events', expect.objectContaining({ method: 'POST' }));
    expect(JSON.parse(vi.mocked(fetch).mock.calls[0][1]?.body as string)).toMatchObject({ title: sample.title, capacity: sample.capacity, host: '', duration: '', venueAddress: '', directions: '' });
  });

  it('searches listed events and only deletes after confirmation', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse([sample]))
      .mockResolvedValueOnce(jsonResponse(undefined, 204));
    window.history.replaceState({}, '', '/index.html');
    render(<App />);
    expect(await screen.findByRole('link', { name: sample.title })).toBeInTheDocument();
    await userEvent.setup().type(screen.getByRole('searchbox', { name: 'Search events' }), 'not found');
    expect(screen.getByText('No events match your search. Try another name.')).toBeInTheDocument();
    await userEvent.clear(screen.getByRole('searchbox', { name: 'Search events' }));
    await userEvent.click(screen.getByRole('button', { name: `Actions for ${sample.title}` }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete event' }));
    const dialog = screen.getByRole('alertdialog');
    expect(within(dialog).getByText(sample.title)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Keep event' }));
    expect(fetch).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: `Actions for ${sample.title}` }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete event' }));
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete event' }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('status')).toHaveTextContent('deleted');
    expect(screen.queryByRole('link', { name: sample.title })).not.toBeInTheDocument();
  });

  it('loads existing event data for editing and sends the update', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse(sample))
      .mockResolvedValueOnce(jsonResponse({ ...sample, title: 'Edited garden day' }));
    window.history.replaceState({}, '', `/event-form.html?mode=edit&id=${sample.id}`);
    render(<App />);
    const title = await screen.findByLabelText(/event title/i) as HTMLInputElement;
    expect(title.value).toBe(sample.title);
    fireEvent.change(title, { target: { value: 'Edited garden day' } });
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }));
    expect(await screen.findByRole('status')).toHaveTextContent('Event updated.');
    expect(fetch).toHaveBeenLastCalledWith(`/api/events/${sample.id}`, expect.objectContaining({ method: 'PUT' }));
  });

  it('shows a list error and recovers when loading is retried', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse({ message: 'Events could not be loaded.' }, 503))
      .mockResolvedValueOnce(jsonResponse([sample]));
    window.history.replaceState({}, '', '/index.html');
    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Events could not be loaded.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: sample.title })).toBeInTheDocument();
  });

  it('shows an error when the event form cannot load an existing event', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({ message: 'Event not found.' }, 404));
    window.history.replaceState({}, '', `/event-form.html?mode=edit&id=${sample.id}`);
    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Event not found.');
  });

  it('shows an error when saving an edited event fails', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse(sample))
      .mockResolvedValueOnce(jsonResponse({ message: 'Event could not be saved.' }, 500));
    window.history.replaceState({}, '', `/event-form.html?mode=edit&id=${sample.id}`);
    render(<App />);
    const title = await screen.findByLabelText(/event title/i);
    fireEvent.change(title, { target: { value: 'Edited garden day' } });
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Event could not be saved.');
  });
});
