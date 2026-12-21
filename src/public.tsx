import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { eventsApi, type EventItem } from './api';
import './public.css';

const categoryArtwork = [
  { match: /garden|outdoor|park/i, label: 'OUTDOORS', palette: 'sage', symbol: '✿' },
  { match: /potluck|food|cook|coffee/i, label: 'FOOD & DRINK', palette: 'coral', symbol: '♨' },
  { match: /learn|workshop|watercolor|class/i, label: 'LEARN', palette: 'blue', symbol: '⌁' },
  { match: /yoga|wellbeing|wellness/i, label: 'WELLBEING', palette: 'yellow', symbol: '✳' },
  { match: /book|reading/i, label: 'COMMUNITY', palette: 'lavender', symbol: '⌑' },
  { match: /music|open mic|session/i, label: 'MUSIC', palette: 'pink', symbol: '♫' }
];

function artworkFor(event: Pick<EventItem, 'title' | 'description'>) {
  const text = `${event.title} ${event.description}`;
  return categoryArtwork.find(category => category.match.test(text)) ?? categoryArtwork[4];
}
const dateFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
const timeFormatter = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });

function formatDate(value: string) {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed.valueOf()) ? value : dateFormatter.format(parsed);
}

function formatTime(value: string) {
  const [hour, minute] = value.split(':').map(Number);
  const parsed = new Date(Date.UTC(2020, 0, 1, hour, minute));
  return Number.isNaN(parsed.valueOf()) ? value : timeFormatter.format(parsed);
}

function remaining(event: EventItem) {
  return Math.max(0, event.remainingCapacity ?? event.capacity - (event.registeredCount ?? 0));
}

function PublicHeader({ detail = false }: { detail?: boolean }) {
  return <header className="public-header">
    <a className="public-brand" href="public-events.html" aria-label="EventNest events home"><span className="public-brand-mark" aria-hidden="true"><i /><i /><i /></span><span>eventnest</span></a>
    <nav className="public-nav" aria-label="Main navigation"><a className={!detail ? 'current' : ''} href="public-events.html">Explore events</a><a href="public-events.html#upcoming">Upcoming</a></nav>
    <a className="public-header-note" href="public-events.html#upcoming">Find your next gathering <span aria-hidden="true">↗</span></a>
  </header>;
}

function EventArtwork({ event, detail = false }: { event: Pick<EventItem, 'title' | 'description'>; detail?: boolean }) {
  const artwork = artworkFor(event);
  return <div className={`public-event-art art-${artwork.palette}${detail ? ' detail-artwork' : ''}`} aria-hidden="true">
    <span>{artwork.symbol}</span><span className="public-art-label">{artwork.label}</span>
  </div>;
}

export function PublicEvents() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    eventsApi.list().then(setEvents).catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : 'Events could not be loaded. Please try again.');
    }).finally(() => setLoading(false));
  }, []);

  const upcoming = events.filter(event => event.eventDate >= new Date().toISOString().slice(0, 10));
  return <div className="public-app">
    <PublicHeader />
    <main className="public-page-container">
      <section className="welcome-hero">
        <div className="welcome-copy"><div className="public-eyebrow">YOUR COMMUNITY, TOGETHER</div><h1>Good things happen<br />when we gather.</h1><p>Meet your neighbors, learn something new, and make room for a little more community.</p><a className="public-button" href="#upcoming">Explore upcoming events <span aria-hidden="true">↓</span></a></div>
        <div className="hero-art" aria-hidden="true"><span className="art-sun" /><span className="art-orbit orbit-one" /><span className="art-orbit orbit-two" /><span className="art-flower flower-a">✿</span><span className="art-flower flower-b">✳</span><span className="art-hill hill-a" /><span className="art-hill hill-b" /><span className="art-home">⌂</span></div>
        <div className="hero-caption"><span className="caption-dot" /> Made for the people who bring people together</div>
      </section>
      <section className="public-events-section" id="upcoming" aria-labelledby="upcoming-title">
        <div className="public-section-heading"><div><div className="public-eyebrow">MAKE A LITTLE TIME</div><h2 id="upcoming-title">Upcoming events</h2><p>Find something that feels like you.</p></div><span className="event-count">{loading ? 'Loading…' : `${upcoming.length} ${upcoming.length === 1 ? 'gathering' : 'gatherings'}`}</span></div>
        {error && <div className="public-alert" role="alert">{error}</div>}
        <div className="public-event-grid">
          {upcoming.map(event => <article className="public-event-card" key={event.id}>
            <EventArtwork event={event} />
            <div className="public-event-card-body"><div className="public-event-date"><span>{new Date(`${event.eventDate}T00:00:00.000Z`).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }).toUpperCase()}</span><strong>{new Date(`${event.eventDate}T00:00:00.000Z`).getUTCDate()}</strong></div><div className="public-event-copy"><h3>{event.title}</h3><p className="public-event-meta">{formatTime(event.startTime)} <span>·</span> {event.venue}</p><p className="public-event-description">{event.description || 'Join your community for a shared gathering.'}</p></div></div>
            <div className="public-event-card-footer"><span className={`public-spots${remaining(event) === 0 ? ' full' : ''}`}><i />{remaining(event) === 0 ? 'Event full' : `${remaining(event)} ${remaining(event) === 1 ? 'spot' : 'spots'} left`}</span><a className="public-text-link" href={`public-event.html?id=${encodeURIComponent(event.id)}`}>View event <span aria-hidden="true">→</span></a></div>
          </article>)}
        </div>
        {!loading && !error && upcoming.length === 0 && <div className="public-empty">There are no upcoming events right now. Please check back soon.</div>}
        {loading && <div className="public-empty" role="status">Loading upcoming events…</div>}
      </section>
      <footer className="public-footer">Made with care for your community <span>✿</span></footer>
    </main>
  </div>;
}

export function PublicEvent() {
  const id = new URLSearchParams(location.search).get('id') ?? '';
  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) {
      setLoadError('Choose an event from the upcoming events list.');
      setLoading(false);
      return;
    }
    eventsApi.get(id).then(setEvent).catch((cause: unknown) => {
      setLoadError(cause instanceof Error ? cause.message : 'Event could not be loaded. Please try again.');
    }).finally(() => setLoading(false));
  }, [id]);

  function updateName(value: string) {
    setName(value);
    setErrors(current => ({ ...current, name: undefined }));
    setFeedback(null);
  }

  function updateEmail(value: string) {
    setEmail(value);
    setErrors(current => ({ ...current, email: undefined }));
    setFeedback(null);
  }

  async function submitRegistration(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (!event) return;
    const nextErrors: { name?: string; email?: string } = {};
    if (!name.trim()) nextErrors.name = 'Your name is required.';
    if (!email.trim()) nextErrors.email = 'Your email address is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = 'Enter a valid email address.';
    setErrors(nextErrors);
    setFeedback(null);
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      const updated = await eventsApi.register(event.id, { name: name.trim(), email: email.trim() });
      setEvent(updated);
      setName('');
      setEmail('');
      setFeedback({ kind: 'success', message: 'You’re registered! Your spot is saved.' });
    } catch (cause) {
      setFeedback({ kind: 'error', message: cause instanceof Error ? cause.message : 'Registration could not be completed. Please try again.' });
      if (event) {
        try { setEvent(await eventsApi.get(event.id)); } catch { /* Keep the last known event details visible. */ }
      }
    } finally {
      setSubmitting(false);
    }
  }

  const placesLeft = event ? remaining(event) : 0;
  return <div className="public-app">
    <PublicHeader detail />
    <main className="public-detail-container">
      <a className="public-back-link" href="public-events.html#upcoming"><span aria-hidden="true">←</span> All upcoming events</a>
      {loadError && <div className="public-alert" role="alert">{loadError} <a href="public-events.html">Browse events</a></div>}
      {loading && <div className="public-empty" role="status">Loading event details…</div>}
      {event && <section className="public-detail-layout" aria-labelledby="event-title">
        <div className="public-detail-main"><EventArtwork event={event} detail />
          <div className="public-detail-copy"><div className="public-detail-kicker"><span className="public-eyebrow">A COMMUNITY GATHERING</span><span className={`public-spots${placesLeft === 0 ? ' full' : ''}`}><i />{placesLeft === 0 ? 'Event full' : `${placesLeft} ${placesLeft === 1 ? 'spot' : 'spots'} left`}</span></div>
            <h1 id="event-title">{event.title}</h1><p className="public-detail-intro">{event.description || 'Join your community for a shared gathering.'}</p>
            <div className="public-detail-facts"><div className="public-fact-row"><span className="fact-icon">◷</span><div><strong>{formatDate(event.eventDate)} · {formatTime(event.startTime)}</strong><span>Plan for about 90 minutes together</span></div></div><div className="public-fact-row"><span className="fact-icon">⌖</span><div><strong>{event.venue}</strong><span>Event venue</span></div></div></div>
            <div className="public-detail-note"><span aria-hidden="true">✦</span><p>Come as you are. There’s no experience needed, and everyone is welcome.</p></div>
          </div>
        </div>
        <aside className="public-registration-card" aria-labelledby="registration-title"><div className="registration-heading"><div className="public-eyebrow">SAVE YOUR SPOT</div><h2 id="registration-title">Join this gathering</h2><p>Share your details to register for this event.</p></div>
          <form className="public-registration-form" noValidate onSubmit={submitRegistration}>
            <div className="public-field-group"><label htmlFor="attendee-name">Your name <span className="required-mark">*</span></label><input id="attendee-name" name="name" type="text" autoComplete="name" placeholder="e.g. Alex Morgan" maxLength={120} required value={name} onChange={input => updateName(input.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby="name-error"/><span className="public-field-error" id="name-error">{errors.name}</span></div>
            <div className="public-field-group"><label htmlFor="attendee-email">Email address <span className="required-mark">*</span></label><input id="attendee-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} required value={email} onChange={input => updateEmail(input.target.value)} aria-invalid={Boolean(errors.email)} aria-describedby="email-error"/><span className="public-field-error" id="email-error">{errors.email}</span></div>
            {feedback && <div className={`public-form-alert alert-${feedback.kind}`} role={feedback.kind === 'error' ? 'alert' : 'status'}>{feedback.message}</div>}
            <button className="public-button public-register-button" type="submit" disabled={submitting || loading || placesLeft === 0}>{submitting ? 'Registering…' : placesLeft === 0 ? 'Event is full' : 'Register for event'} <span aria-hidden="true">→</span></button>
            <p className="privacy-note">Your details are only used for this event registration.</p>
          </form>
          <div className="capacity-note"><span className="capacity-icon">✓</span><span><strong>{placesLeft} {placesLeft === 1 ? 'place' : 'places'} available</strong><br />Registration closes when the event is full.</span></div>
        </aside>
      </section>}
      <footer className="public-footer">Made with care for your community <span>✿</span></footer>
    </main>
  </div>;
}

export function PublicApp() {
  return location.pathname.endsWith('public-event.html') ? <PublicEvent /> : <PublicEvents />;
}
