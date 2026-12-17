export interface EventItem {
  id: string;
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
  confirmedAttendees: number;
  availableCapacity: number;
}

export type EventDraft = Pick<EventItem, 'title' | 'description' | 'eventDate' | 'startTime' | 'venue' | 'host' | 'duration' | 'venueAddress' | 'directions' | 'capacity'>;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers }
    });
  } catch {
    throw new Error('Unable to connect. Check your connection and try again.');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { message?: string } | null;
    throw new Error(body?.message ?? 'Something went wrong. Please try again.');
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const eventsApi = {
  list: () => request<EventItem[]>('/api/events'),
  upcoming: () => request<EventItem[]>('/api/events/upcoming'),
  get: (id: string) => request<EventItem>(`/api/events/${encodeURIComponent(id)}`),
  create: (event: EventDraft) => request<EventItem>('/api/events', { method: 'POST', body: JSON.stringify(event) }),
  update: (id: string, event: EventDraft) => request<EventItem>(`/api/events/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(event) }),
  remove: (id: string) => request<void>(`/api/events/${encodeURIComponent(id)}`, { method: 'DELETE' })
};
