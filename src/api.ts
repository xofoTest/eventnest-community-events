export interface EventItem {
  id: string;
  title: string;
  description: string;
  eventDate: string;
  startTime: string;
  venue: string;
  capacity: number;
  registeredCount?: number;
  remainingCapacity?: number;
}

export type EventDraft = Omit<EventItem, 'id'>;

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
  get: (id: string) => request<EventItem>(`/api/events/${encodeURIComponent(id)}`),
  create: (event: EventDraft) => request<EventItem>('/api/events', { method: 'POST', body: JSON.stringify(event) }),
  update: (id: string, event: EventDraft) => request<EventItem>(`/api/events/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(event) }),
  remove: (id: string) => request<void>(`/api/events/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  register: (id: string, attendee: { name: string; email: string }) => request<EventItem>(
    `/api/events/${encodeURIComponent(id)}/registrations`, { method: 'POST', body: JSON.stringify(attendee) }
  )
};
