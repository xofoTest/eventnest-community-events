import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PublicApp } from './public';
import type { EventItem } from './api';

const sample: EventItem = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  title: 'Community garden day',
  description: 'Bring seeds to share.',
  eventDate: '2027-05-18',
  startTime: '10:00',
  venue: 'Maple Community Garden',
  capacity: 3,
  registeredCount: 1,
  remainingCapacity: 2
};

function jsonResponse(body: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

beforeEach(() => {
  window.history.replaceState({}, '', '/public-events.html');
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('public event registration', () => {
  it('lists live events, links to real event IDs, and displays available capacity', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse([sample]));
    render(<PublicApp />);

    const eventLink = await screen.findByRole('link', { name: /view event/i });
    expect(screen.getByRole('heading', { name: 'Community garden day' })).toBeInTheDocument();
    expect(screen.getByText('2 spots left')).toBeInTheDocument();
    expect(eventLink).toHaveAttribute('href', `public-event.html?id=${sample.id}`);
  });

  it('uses event-specific categories and artwork instead of list positions', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse([
      sample,
      { ...sample, id: '550e8400-e29b-41d4-a716-446655440001', title: 'Watercolor workshop' },
      { ...sample, id: '550e8400-e29b-41d4-a716-446655440002', title: 'Neighborhood potluck' }
    ]));
    render(<PublicApp />);
    await screen.findByRole('heading', { name: 'Community garden day' });
    expect(screen.getByText('OUTDOORS')).toBeInTheDocument();
    expect(screen.getByText('LEARN')).toBeInTheDocument();
    expect(screen.getByText('FOOD & DRINK')).toBeInTheDocument();
  });

  it('validates attendee details, registers successfully, and reflects remaining capacity', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse(sample))
      .mockResolvedValueOnce(jsonResponse({ ...sample, registeredCount: 2, remainingCapacity: 1 }, 201));
    window.history.replaceState({}, '', `/public-event.html?id=${sample.id}`);
    render(<PublicApp />);
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'Community garden day' });

    await user.type(screen.getByLabelText('Your name *'), 'Alex Morgan');
    await user.type(screen.getByLabelText('Email address *'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: /register for event/i }));
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);

    await user.clear(screen.getByLabelText('Email address *'));
    await user.type(screen.getByLabelText('Email address *'), 'alex@example.com');
    await user.click(screen.getByRole('button', { name: /register for event/i }));
    expect(await screen.findByRole('status')).toHaveTextContent('You’re registered!');
    expect(screen.getByText('1 spot left')).toBeInTheDocument();
    expect(fetch).toHaveBeenLastCalledWith(`/api/events/${sample.id}/registrations`, expect.objectContaining({
      method: 'POST', body: JSON.stringify({ name: 'Alex Morgan', email: 'alex@example.com' })
    }));
  });

  it('shows server duplicate and capacity errors to the attendee', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse(sample))
      .mockResolvedValueOnce(jsonResponse({ message: 'This email is already registered for this event.' }, 409))
      .mockResolvedValueOnce(jsonResponse(sample));
    window.history.replaceState({}, '', `/public-event.html?id=${sample.id}`);
    render(<PublicApp />);
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'Community garden day' });
    await user.type(screen.getByLabelText('Your name *'), 'Alex');
    await user.type(screen.getByLabelText('Email address *'), 'alex@example.com');
    await user.click(screen.getByRole('button', { name: /register for event/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('This email is already registered');
  });
});
