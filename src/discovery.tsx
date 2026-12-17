import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { eventsApi, type EventItem } from './api';
import '../.xofo/approved-ui/v1/styles.css';

const dateFormat = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const cardDateFormat = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const timeFormat = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
const artClasses = ['art-sage', 'art-coral', 'art-blue', 'art-yellow', 'art-lavender', 'art-pink'];
const artSymbols = ['✿', '♨', '♫', '✳', '⌁', '✿'];

function formatDate(value: string, formatter: Intl.DateTimeFormat) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.valueOf()) ? value : formatter.format(date);
}

function formatTime(value: string) {
  const [hours, minutes] = value.split(':').map(Number);
  const date = new Date(Date.UTC(2020, 0, 1, hours, minutes));
  return Number.isNaN(date.valueOf()) ? value : timeFormat.format(date);
}

function EventNestShell({ children, detail = false }: { children: React.ReactNode; detail?: boolean }) {
  return <div className="app-shell">
    <aside className="sidebar" aria-label="Main navigation">
      <a className="brand" href="discover.html" aria-label="EventNest home"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span><span>eventnest</span></a>
      <div className="workspace-label">YOUR COMMUNITY</div>
      <nav className="side-nav"><a className="nav-link active" href="discover.html" aria-current={!detail ? 'page' : undefined}><span className="nav-icon" aria-hidden="true">⌕</span><span>Discover events</span></a></nav>
      <div className="sidebar-bottom"><div className="help-card"><span className="help-icon">?</span><div><strong>Need help?</strong><span>Find your next gathering</span></div><span className="arrow">↗</span></div><div className="profile-row"><div className="avatar">AL</div><div className="profile-info"><strong>Alex Lee</strong><span>Community member</span></div><span className="profile-menu" aria-hidden="true">···</span></div></div>
    </aside>
    <main className="main-content">
      <header className="topbar"><div className="mobile-brand"><span className="brand-mark" aria-hidden="true"><i /><i /><i /></span> eventnest</div><span className="topbar-context">{detail ? <><a href="discover.html">Discover events</a><span className="crumb-divider">/</span><span>Event details</span></> : <>Community <span className="crumb-divider">/</span> Discover events</>}</span><div className="topbar-right"><span className="today-label">OPEN TO EVERYONE</span><div className="avatar avatar-small">AL</div></div></header>
      {children}
    </main>
  </div>;
}

function EventDiscovery() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadEvents() {
    setLoading(true);
    try {
      setEvents(await eventsApi.upcoming());
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Events could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void loadEvents(); }, []);

  return <EventNestShell><div className="content-wrap">
    <section className="page-heading"><div><div className="eyebrow">FIND YOUR PEOPLE</div><h1>Discover events</h1><p className="page-intro">Good things happen when we get together.</p></div><span className="date-note"><span className="date-spark">✳</span> Coming up in your community</span></section>
    <section className="discovery-intro" aria-label="Upcoming events introduction"><div><span className="intro-kicker">MAKE ROOM FOR SOMETHING GOOD</span><h2>Your next favorite<br />memory is out there.</h2><p>Meet neighbors, learn something new, and share a little time together.</p></div><div className="intro-art" aria-hidden="true"><span className="art-sun" /><span className="art-orbit orbit-one" /><span className="art-orbit orbit-two" /><span className="art-flower flower-a">✿</span><span className="art-flower flower-b">✳</span><span className="art-flower flower-c">✿</span></div></section>
    <section className="events-section" aria-labelledby="upcoming-title">
      <div className="section-heading"><div><h2 id="upcoming-title">Upcoming events <span className="heading-count">{events.length}</span></h2><p>Pick a date and come as you are.</p></div><span className="section-note">All times shown in local time</span></div>
      {error && <div className="empty-state" role="alert">{error} <button type="button" className="card-link" onClick={() => void loadEvents()}>Try again</button></div>}
      {loading && !error && <div className="empty-state" role="status">Loading upcoming events…</div>}
      {!loading && !error && events.length === 0 && <div className="empty-state"><span className="empty-icon">✳</span><h3>Nothing on the calendar just yet</h3><p>Check back soon—new community events are always in the making.</p></div>}
      {!error && events.length > 0 && <div className="event-grid">{events.map((event, index) => {
        const full = event.availableCapacity === 0;
        return <article className="event-card" key={event.id}>
          <div className={`card-art ${artClasses[index % artClasses.length]}`}><span className="art-date">{formatDate(event.eventDate, new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })).toUpperCase()} <b>{new Date(`${event.eventDate}T00:00:00.000Z`).getUTCDate()}</b></span><span className="card-symbol">{artSymbols[index % artSymbols.length]}</span></div>
          <div className="card-content"><div className="card-meta"><span>{formatDate(event.eventDate, cardDateFormat).toUpperCase()}</span><span className="meta-dot">·</span><span>{formatTime(event.startTime)}</span></div><h3><a href={`event-details.html?id=${encodeURIComponent(event.id)}`}>{event.title}</a></h3><p className="card-venue"><span aria-hidden="true">⌖</span> {event.venue}</p><p className="card-description">{event.description || 'Event details and a warm welcome await.'}</p><div className="card-footer"><span className={`capacity-label${full ? ' full-label' : ''}`}><span className="capacity-dot" />{full ? 'Full · 0 spots left' : `${event.availableCapacity} of ${event.capacity} spots left`}</span><a className="card-link" href={`event-details.html?id=${encodeURIComponent(event.id)}`} aria-label={`View ${event.title} details`}>View event <span aria-hidden="true">→</span></a></div></div>
        </article>;
      })}</div>}
      {!loading && !error && events.length > 0 && <footer className="list-footer"><span>Showing <strong>{events.length}</strong> upcoming events</span><span>Made for the people who bring people together <b>✿</b></span></footer>}
    </section>
    <footer className="page-footer">Made for the people who bring people together <span>✿</span></footer>
  </div></EventNestShell>;
}

function EventDetails() {
  const id = new URLSearchParams(location.search).get('id');
  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState(id ? '' : 'Choose an event from the upcoming events list.');
  useEffect(() => {
    if (!id) return;
    eventsApi.get(id).then(setEvent).catch(reason => setError(reason instanceof Error ? reason.message : 'Event details could not be loaded.')).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <EventNestShell detail><div className="content-wrap detail-wrap"><a className="back-link" href="discover.html"><span aria-hidden="true">←</span> Back to all events</a><p role="status" className="empty-state">Loading event details…</p></div></EventNestShell>;
  if (!event || error) return <EventNestShell detail><div className="content-wrap detail-wrap"><a className="back-link" href="discover.html"><span aria-hidden="true">←</span> Back to all events</a><div className="empty-state" role={error ? 'alert' : 'status'}>{error || 'Event not found.'}</div></div></EventNestShell>;

  const full = event.availableCapacity === 0;
  const attendancePercent = event.capacity > 0 ? Math.min(100, event.confirmedAttendees / event.capacity * 100) : 0;
  return <EventNestShell detail><div className="content-wrap detail-wrap">
    <a className="back-link" href="discover.html"><span aria-hidden="true">←</span> Back to all events</a>
    <section className="detail-heading"><div className="eyebrow">A LITTLE TIME TOGETHER</div><h1>{event.title}</h1><p className="detail-lede">{event.description || 'More details will be shared by the event organizer.'}</p><div className="detail-tags"><span className="detail-tag"><span>▦</span> {formatDate(event.eventDate, cardDateFormat)}</span><span className="detail-tag"><span>◷</span> {formatTime(event.startTime)}</span>{event.duration && <span className="detail-tag"><span>◷</span> {event.duration}</span>}</div></section>
    <div className="detail-layout"><div className="detail-main-column">
      <div className={`detail-illustration ${artClasses[Array.from(event.id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % artClasses.length]}`} role="img" aria-label={`Event illustration for ${event.title}`}><span className="garden-sun" /><span className="garden-hill hill-back" /><span className="garden-hill hill-front" /><span className="garden-house">⌂</span><span className="garden-flower flower-one">✿</span><span className="garden-flower flower-two">✿</span><span className="garden-caption">MAKE TIME TOGETHER</span></div>
      <section className="detail-panel description-panel"><div className="panel-title"><span className="panel-icon">✳</span><div><h2>About this event</h2><p>Everything you need to know before you come.</p></div></div><div className="description-copy">{event.description ? event.description.split(/\n+/).map((paragraph, index) => <p key={index}>{paragraph}</p>) : <p>The organizer hasn’t added a description yet.</p>}</div>{event.host && <div className="host-row"><div className="host-avatar">{event.host.slice(0, 2).toUpperCase()}</div><div><span className="host-label">HOSTED BY</span><strong>{event.host}</strong></div><span className="host-note">Community hosts</span></div>}</section>
      <section className="detail-panel plan-panel"><div className="panel-title"><span className="panel-icon icon-warm">⌖</span><div><h2>Where to meet</h2><p>Plan your visit to the event venue.</p></div></div><div className="venue-card"><span className="venue-pin">⌖</span><div><strong>{event.venue}</strong>{event.venueAddress && <span>{event.venueAddress}</span>}{event.directions && <span className="venue-extra">{event.directions}</span>}</div></div></section>
    </div><aside className="detail-sidebar"><section className="detail-panel event-info"><div className="info-heading"><span>EVENT DETAILS</span><span className="info-spark">✳</span></div><div className="info-row"><span className="info-icon">▦</span><div><span className="info-label">DATE</span><strong>{formatDate(event.eventDate, dateFormat)}</strong></div></div><div className="info-row"><span className="info-icon">◷</span><div><span className="info-label">TIME</span><strong>{formatTime(event.startTime)}</strong><span className="info-subtext">Local time</span></div></div><div className="info-row"><span className="info-icon">⌖</span><div><span className="info-label">VENUE</span><strong>{event.venue}</strong>{event.venueAddress && <span className="info-subtext">{event.venueAddress}</span>}</div></div><div className="info-divider" /><div className="availability"><div className="availability-top"><span>AVAILABLE CAPACITY</span><span className={full ? 'availability-open full-label' : 'availability-open'}>{full ? 'Event full' : 'Spots available'}</span></div><strong><span className="remaining-count">{event.availableCapacity}</span> <span>of {event.capacity} places remaining</span></strong><div className="capacity-track" role="img" aria-label={`${event.confirmedAttendees} of ${event.capacity} places taken`}><span style={{ width: `${attendancePercent}%` }} /></div><p>{event.confirmedAttendees} {event.confirmedAttendees === 1 ? 'neighbor is' : 'neighbors are'} already coming.</p></div></section>
      <div className="welcome-note"><span className="welcome-flower">✿</span><div><strong>Everyone’s welcome</strong><p>Come as you are. We’re glad you’re here.</p></div></div><a className="back-card" href="discover.html"><span>←</span> Browse more community events</a></aside></div>
    <footer className="page-footer">Made for the people who bring people together <span>✿</span></footer>
  </div></EventNestShell>;
}

export function DiscoveryApp() {
  return location.pathname.endsWith('event-details.html') ? <EventDetails /> : <EventDiscovery />;
}

const rootElement = document.getElementById('root');
if (rootElement) createRoot(rootElement).render(<DiscoveryApp />);
