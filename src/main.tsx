import { useEffect, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { eventsApi, type EventDraft, type EventItem } from './api';
import './styles.css';

const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const timeFormat = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
const artClasses = ['art-sage', 'art-coral', 'art-blue', 'art-yellow', 'art-lavender', 'art-pink'];
const artSymbols = ['✿', '♨', '⌁', '✳', '⌑', '♫'];

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.valueOf()) ? value : dateFormat.format(date);
}

function formatTime(value: string) {
  const [hours, minutes] = value.split(':').map(Number);
  const date = new Date(Date.UTC(2020, 0, 1, hours, minutes));
  return Number.isNaN(date.valueOf()) ? value : timeFormat.format(date);
}

function Shell({ children, form = false }: { children: ReactNode; form?: boolean }) {
  return <div className="app-shell">
    <aside className="sidebar" aria-label="Main navigation">
      <a className="brand" href="index.html" aria-label="EventNest home"><span className="brand-mark" aria-hidden="true"><span /><span /><span /></span><span>eventnest</span></a>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav"><a className="nav-link active" href="index.html" aria-current={!form ? 'page' : undefined}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="16" rx="2.5" /><path d="M8 3v3M16 3v3M4 9.5h16M8 13h3M8 16.5h6" /></svg><span>Events</span></a></nav>
      <div className="sidebar-bottom"><div className="help-card"><span className="help-icon">?</span><div><strong>Need help?</strong><span>Visit the organizer guide</span></div><span className="arrow">↗</span></div><div className="profile-row"><div className="avatar">JM</div><div className="profile-info"><strong>Jordan Miller</strong><span>Organizer</span></div><span className="profile-menu" aria-hidden="true">···</span></div></div>
    </aside>
    <main className="main-content">
      <header className="topbar"><div className="mobile-brand"><span className="brand-mark" aria-hidden="true"><span /><span /><span /></span> eventnest</div><span className="topbar-context">{form ? <><a href="index.html">Events</a><span className="crumb-divider">/</span><span>{new URLSearchParams(location.search).get('mode') === 'edit' ? 'Edit event' : 'Create event'}</span></> : <>Organizer workspace <span className="crumb-divider">/</span> Events</>}</span><div className="topbar-right"><span className="today-label">ORGANIZER WORKSPACE</span><div className="avatar avatar-small">JM</div></div></header>
      {children}
    </main>
  </div>;
}

function EventList() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [menuEvent, setMenuEvent] = useState<string | null>(null);
  const [deleteEvent, setDeleteEvent] = useState<EventItem | null>(null);
  const [toast, setToast] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function loadEvents() {
    setLoading(true);
    try {
      setEvents(await eventsApi.list());
      setLoadError('');
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Events could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadEvents(); }, []);
  const visibleEvents = useMemo(() => events.filter(event => event.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())), [events, search]);
  const totalCapacity = events.reduce((sum, event) => sum + event.capacity, 0);
  const nextEvent = events.filter(event => event.eventDate >= new Date().toISOString().slice(0, 10)).sort((a, b) => a.eventDate.localeCompare(b.eventDate) || a.startTime.localeCompare(b.startTime))[0];

  async function confirmDelete() {
    if (!deleteEvent) return;
    setDeleting(true);
    try {
      await eventsApi.remove(deleteEvent.id);
      setEvents(current => current.filter(event => event.id !== deleteEvent.id));
      setToast(`“${deleteEvent.title}” deleted`);
      setDeleteEvent(null);
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Event could not be deleted. Please try again.');
      setDeleteEvent(null);
    } finally {
      setDeleting(false);
    }
  }

  return <Shell><div className="content-wrap">
    <section className="page-heading"><div><div className="eyebrow">YOUR COMMUNITY, TOGETHER</div><h1>Events</h1><p className="page-intro">Create moments worth gathering for.</p></div><a className="button button-primary" href="event-form.html?mode=create"><span className="plus">+</span> Create event</a></section>
    <section className="summary-grid" aria-label="Event overview">
      <article className="summary-card"><div className="summary-top"><span>Total events</span><span className="summary-icon icon-lilac">◷</span></div><div className="summary-number">{events.length}</div><div className="summary-foot"><span className="tiny-dot dot-green" /> Across your community</div></article>
      <article className="summary-card"><div className="summary-top"><span>Attendee capacity</span><span className="summary-icon icon-peach">♧</span></div><div className="summary-number">{totalCapacity}</div><div className="summary-foot">Total places available</div></article>
      <article className="summary-card summary-highlight"><div className="summary-top"><span>Next event</span><span className="summary-icon icon-green">✳</span></div><div className="next-event-title">{nextEvent?.title ?? 'No upcoming events'}</div><div className="summary-foot">{nextEvent ? <><span className="tiny-dot dot-green" /> {formatDate(nextEvent.eventDate)} <span className="summary-separator">·</span> {formatTime(nextEvent.startTime)}</> : 'Add an event to your calendar'}</div></article>
    </section>
    <section className="events-section" aria-labelledby="events-title">
      <div className="section-heading"><div><h2 id="events-title">All events <span className="heading-count">{events.length}</span></h2><p>Keep your community calendar in good shape.</p></div><a className="text-link" href="event-form.html?mode=create">+ Add an event</a></div>
      <div className="toolbar"><label className="search-box"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m15.5 15.5 4 4" /></svg><input type="search" placeholder="Search events" aria-label="Search events" value={search} onChange={event => setSearch(event.target.value)} /></label></div>
      {loadError && <div className="list-error" role="alert">{loadError} <button type="button" className="text-link" onClick={() => void loadEvents()}>Try again</button></div>}
      <div className="table-wrap"><table className="events-table"><thead><tr><th scope="col">EVENT</th><th scope="col">DATE &amp; TIME</th><th scope="col">VENUE</th><th scope="col">CAPACITY</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>{visibleEvents.map((event, index) => <tr key={event.id} data-title={event.title}><td><div className="event-cell"><span className={`event-art ${artClasses[index % artClasses.length]}`} aria-hidden="true">{artSymbols[index % artSymbols.length]}</span><div><a className="event-name" href={`event-form.html?mode=edit&id=${encodeURIComponent(event.id)}`}>{event.title}</a><span className="event-subtitle">{event.description || event.venue}</span></div></div></td><td><span className="cell-primary">{formatDate(event.eventDate)}</span><span className="cell-secondary">{formatTime(event.startTime)}</span></td><td><span className="cell-primary">{event.venue}</span></td><td><div className="capacity-cell"><span>{event.capacity} places</span></div></td><td className="action-cell"><button className="row-menu" type="button" aria-label={`Actions for ${event.title}`} aria-expanded={menuEvent === event.id} onClick={() => setMenuEvent(menuEvent === event.id ? null : event.id)}>···</button>{menuEvent === event.id && <div className="row-action-popover inline-popover"><a href={`event-form.html?mode=edit&id=${encodeURIComponent(event.id)}`}>Edit event</a><button type="button" className="danger-link" onClick={() => { setDeleteEvent(event); setMenuEvent(null); }}>Delete event</button></div>}</td></tr>)}</tbody>
      </table>{!loading && !loadError && visibleEvents.length === 0 && <div className="empty-state">{events.length === 0 ? 'No events yet. Create your first event to get started.' : 'No events match your search. Try another name.'}</div>}{loading && <div className="empty-state" role="status">Loading events…</div>}</div>
      <div className="table-footer"><span>Showing <strong>{visibleEvents.length}</strong> of {events.length} events</span><span className="page-indicator">{events.length ? `1–${visibleEvents.length}` : '0'} <span>of {events.length}</span></span></div>
    </section>
    <footer className="page-footer">Made for the people who bring people together <span>✿</span></footer>
    {deleteEvent && <div className="dialog-overlay"><section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="dialog-title" aria-describedby="dialog-description"><div className="dialog-mark">!</div><h2 id="dialog-title">Delete this event?</h2><p id="dialog-description"><strong>{deleteEvent.title}</strong> will be removed from your event list. This action can’t be undone.</p><div className="dialog-actions"><button className="button button-secondary" type="button" onClick={() => setDeleteEvent(null)} disabled={deleting}>Keep event</button><button className="button button-danger" type="button" onClick={() => void confirmDelete()} disabled={deleting}>{deleting ? 'Deleting…' : 'Delete event'}</button></div></section></div>}
    {toast && <div className="toast" role="status">{toast}<button className="toast-close" type="button" aria-label="Dismiss message" onClick={() => setToast('')}>×</button></div>}
  </div></Shell>;
}

type FieldErrors = Partial<Record<keyof EventDraft, string>>;
const initialDraft: EventDraft = { title: '', description: '', eventDate: '', startTime: '', venue: '', host: '', duration: '', venueAddress: '', directions: '', capacity: '' as unknown as number };

function EventForm() {
  const params = new URLSearchParams(location.search);
  const editId = params.get('mode') === 'edit' ? params.get('id') : null;
  const [draft, setDraft] = useState<EventDraft>(initialDraft);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(Boolean(editId));
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!editId) return;
    eventsApi.get(editId).then(event => {
      setDraft({ title: event.title, description: event.description, eventDate: event.eventDate, startTime: event.startTime, venue: event.venue, host: event.host, duration: event.duration, venueAddress: event.venueAddress, directions: event.directions, capacity: event.capacity });
      setFormError('');
    }).catch(error => setFormError(error instanceof Error ? error.message : 'Event could not be loaded. Please try again.')).finally(() => setLoading(false));
  }, [editId]);

  const editMode = Boolean(editId);
  const title = editMode ? 'Edit event' : 'Create event';
  function update<K extends keyof EventDraft>(key: K, value: EventDraft[K]) {
    setDraft(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: '' }));
    setFormError('');
    setSuccess('');
  }

  function validate(): FieldErrors {
    const result: FieldErrors = {};
    if (!draft.title.trim()) result.title = 'Event title is required.';
    if (!draft.eventDate) result.eventDate = 'Event date is required.';
    else {
      const date = new Date(`${draft.eventDate}T00:00:00.000Z`);
      if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== draft.eventDate) result.eventDate = 'Enter a valid event date.';
    }
    if (!draft.startTime) result.startTime = 'Start time is required.';
    if (!draft.venue.trim()) result.venue = 'Venue is required.';
    const capacityValue = String(draft.capacity);
    if (!/^\d+$/.test(capacityValue) || !Number.isSafeInteger(Number(capacityValue)) || Number(capacityValue) < 1) result.capacity = 'Enter a whole number greater than zero.';
    return result;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccess('');
    const validation = validate();
    setErrors(validation);
    if (Object.keys(validation).length) {
      setFormError('Check the required fields and correct any invalid values.');
      return;
    }
    setSubmitting(true);
    try {
      const value = { ...draft, title: draft.title.trim(), description: draft.description.trim(), venue: draft.venue.trim(), host: draft.host.trim(), duration: draft.duration.trim(), venueAddress: draft.venueAddress.trim(), directions: draft.directions.trim(), capacity: Number(draft.capacity) };
      if (editId) await eventsApi.update(editId, value);
      else await eventsApi.create(value);
      setFormError('');
      setSuccess(editMode ? 'Event updated. Your changes are ready to review.' : 'Event created. Your event details are ready to review.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Event could not be saved. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return <Shell form><div className="content-wrap form-content-wrap">
    <a className="back-link" href="index.html"><span aria-hidden="true">←</span> Back to events</a>
    <section className="form-page-heading"><div className="eyebrow">MAKE SOMETHING HAPPEN</div><h1>{title === 'Edit event' ? 'Edit event' : 'Create an event'}</h1><p>Share the details so your community knows when and where to meet.</p></section>
    <div className="form-layout"><form className="event-form card-panel" id="event-form" noValidate onSubmit={submit}>
      <div className="form-section-title"><span className="section-number">01</span><div><h2>Event details</h2><p>Start with the essentials. You can update these anytime.</p></div></div>
      <div className="field-group"><label htmlFor="title">Event title <span className="required-mark">*</span></label><input id="title" name="title" type="text" placeholder="e.g. Community garden day" maxLength={100} required value={draft.title} onChange={event => update('title', event.target.value)} aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? 'title-error' : undefined} /><span className="field-hint">Give your event a clear, memorable name.</span><span className="field-error" id="title-error">{errors.title}</span></div>
      <div className="field-group"><label htmlFor="description">Description <span className="optional">Optional</span></label><textarea id="description" name="description" rows={4} placeholder="What should attendees know? Add a little detail about what to expect." value={draft.description} onChange={event => update('description', event.target.value)} /><span className="field-hint">A few helpful details make it easier for people to join.</span></div>
      <div className="form-divider" /><div className="form-section-title"><span className="section-number">02</span><div><h2>When &amp; where</h2><p>Help attendees plan their visit.</p></div></div>
      <div className="field-row"><div className="field-group"><label htmlFor="event-date">Event date <span className="required-mark">*</span></label><input id="event-date" name="eventDate" type="date" required value={draft.eventDate} onChange={event => update('eventDate', event.target.value)} aria-invalid={Boolean(errors.eventDate)} aria-describedby={errors.eventDate ? 'date-error' : undefined} /><span className="field-error" id="date-error">{errors.eventDate}</span></div><div className="field-group"><label htmlFor="start-time">Start time <span className="required-mark">*</span></label><input id="start-time" name="startTime" type="time" required value={draft.startTime} onChange={event => update('startTime', event.target.value)} aria-invalid={Boolean(errors.startTime)} aria-describedby={errors.startTime ? 'time-error' : undefined} /><span className="field-error" id="time-error">{errors.startTime}</span></div></div>
      <div className="field-group"><label htmlFor="venue">Venue <span className="required-mark">*</span></label><input id="venue" name="venue" type="text" placeholder="Venue name" maxLength={160} required value={draft.venue} onChange={event => update('venue', event.target.value)} aria-invalid={Boolean(errors.venue)} aria-describedby={errors.venue ? 'venue-error' : undefined} /><span className="field-error" id="venue-error">{errors.venue}</span></div>
      <div className="field-row"><div className="field-group"><label htmlFor="venue-address">Address for venue</label><input id="venue-address" name="venueAddress" type="text" placeholder="Street address and city" maxLength={240} value={draft.venueAddress} onChange={event => update('venueAddress', event.target.value)} /></div><div className="field-group"><label htmlFor="host">Host</label><input id="host" name="host" type="text" placeholder="Host or community name" maxLength={160} value={draft.host} onChange={event => update('host', event.target.value)} /></div></div>
      <div className="field-row"><div className="field-group"><label htmlFor="duration">Duration</label><input id="duration" name="duration" type="text" placeholder="e.g. 2 hours" maxLength={100} value={draft.duration} onChange={event => update('duration', event.target.value)} /></div><div className="field-group"><label htmlFor="directions">Directions &amp; access information</label><textarea id="directions" name="directions" rows={2} placeholder="Where to meet, entrance, accessibility…" maxLength={5000} value={draft.directions} onChange={event => update('directions', event.target.value)} /></div></div>
      <div className="form-divider" /><div className="form-section-title"><span className="section-number">03</span><div><h2>Capacity</h2><p>Set the maximum number of attendees.</p></div></div>
      <div className="field-group capacity-field"><label htmlFor="capacity">Maximum attendees <span className="required-mark">*</span></label><div className="input-suffix"><input id="capacity" name="capacity" type="number" min="1" step="1" inputMode="numeric" placeholder="e.g. 50" required value={draft.capacity} onChange={event => update('capacity', event.target.value as unknown as number)} aria-invalid={Boolean(errors.capacity)} aria-describedby={errors.capacity ? 'capacity-error' : undefined} /><span>people</span></div><span className="field-hint">Enter a whole number greater than zero.</span><span className="field-error" id="capacity-error">{errors.capacity}</span></div>
      {formError && <div className="form-alert alert-error" role="alert">{formError}</div>}{success && <div className="form-alert alert-success" role="status">{success}</div>}
      <div className="form-actions"><a className="button button-secondary" href="index.html">Cancel</a><button className="button button-primary" type="submit" disabled={loading || submitting}><span>{loading ? 'Loading…' : submitting ? 'Saving…' : editMode ? 'Save changes' : 'Create event'}</span><span aria-hidden="true">→</span></button></div>
    </form>
    <aside className="form-aside"><div className="aside-illustration"><div className="sun" /><div className="little-house">⌂</div><div className="hill hill-back" /><div className="hill hill-front" /><div className="flower flower-one">✿</div><div className="flower flower-two">✿</div></div><h3>Good things start with a gathering.</h3><p>Clear event details help neighbors find their way and feel welcome before they even arrive.</p><div className="aside-tip"><span className="tip-spark">✦</span><span><strong>Quick tip</strong> Add the venue your guests should search for—not just the neighborhood.</span></div></aside></div>
    <footer className="page-footer">Made for the people who bring people together <span>✿</span></footer>
  </div></Shell>;
}

export function App() {
  return location.pathname.endsWith('event-form.html') ? <EventForm /> : <EventList />;
}

const rootElement = document.getElementById('root');
if (rootElement) createRoot(rootElement).render(<App />);
