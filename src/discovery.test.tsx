import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DiscoveryApp } from './discovery';
import type { EventItem } from './api';

const today = new Date().toISOString().slice(0, 10);
const sample: EventItem = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  title: 'Community garden day',
  description: 'Bring seeds to share.\nTools and coffee will be provided.',
  eventDate: today,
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

beforeEach(() => {
  window.history.replaceState({}, '', '/discover.html');
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('attendee event discovery', () => {
  it('lists API-provided upcoming events with date, venue, available capacity, and full status', async () => {
    const fullEvent = { ...sample, id: '650e8400-e29b-41d4-a716-446655440000', title: 'Neighborhood book swap', capacity: 20, confirmedAttendees: 20, availableCapacity: 0 };
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse([sample, fullEvent]));
    render(<DiscoveryApp />);

    expect(await screen.findByRole('heading', { name: 'Upcoming events 2' })).toBeInTheDocument();
    expect(screen.getAllByText('Maple Community Garden')).toHaveLength(2);
    expect(screen.getByText('18 of 24 spots left')).toBeInTheDocument();
    expect(screen.getByText('Full · 0 spots left')).toBeInTheDocument();
    expect(screen.getAllByText(/10:00 AM/)).toHaveLength(2);
    expect(fetch).toHaveBeenCalledWith('/api/events/upcoming', expect.any(Object));
  });

  it('shows the designed empty state when no upcoming events are returned', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse([]));
    render(<DiscoveryApp />);
    expect(await screen.findByRole('heading', { name: 'Nothing on the calendar just yet' })).toBeInTheDocument();
    expect(screen.getByText(/new community events are always in the making/i)).toBeInTheDocument();
  });

  it('opens complete event details and provides back navigation', async () => {
    window.history.replaceState({}, '', `/event-details.html?id=${sample.id}`);
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(sample));
    render(<DiscoveryApp />);

    expect(await screen.findByRole('heading', { name: sample.title })).toBeInTheDocument();
    expect(screen.getByText('Bring seeds to share.')).toBeInTheDocument();
    expect(screen.getByText('Tools and coffee will be provided.')).toBeInTheDocument();
    expect(screen.getByText('Maple Garden Neighbors')).toBeInTheDocument();
    expect(screen.getByText('2 hours')).toBeInTheDocument();
    expect(screen.getAllByText('42 Maple Avenue, Brookside')).toHaveLength(2);
    expect(screen.getByText('Look for the green gate by the west entrance.')).toBeInTheDocument();
    expect(screen.getAllByText('Maple Community Garden')).toHaveLength(2);
    expect(screen.getByText('18')).toBeInTheDocument();
    expect(screen.getByText('6 neighbors are already coming.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to all events/i })).toHaveAttribute('href', 'discover.html');
    expect(fetch).toHaveBeenCalledWith(`/api/events/${sample.id}`, expect.any(Object));
  });

  it('reports an unavailable event rather than leaving a blank detail page', async () => {
    window.history.replaceState({}, '', `/event-details.html?id=${sample.id}`);
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({ message: 'Event not found.' }, 404));
    render(<DiscoveryApp />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Event not found.');
    expect(screen.getByRole('link', { name: /Back to all events/i })).toBeInTheDocument();
  });

  it('allows visitors to retry after an event list request fails', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse({ message: 'Events unavailable.' }, 503))
      .mockResolvedValueOnce(jsonResponse([sample]));
    render(<DiscoveryApp />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Events unavailable.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: sample.title })).toBeInTheDocument();
  });
});
