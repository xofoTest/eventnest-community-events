# EventNest

EventNest is an organizer-facing community events manager. Organizers can create, browse, search, update, and delete events, with validation and persistent PostgreSQL storage.

## Technology

- React and TypeScript with Vite for the web application.
- Node.js, Express, TypeScript, and `pg` for the event API.
- PostgreSQL for event persistence.
- Vitest, Testing Library, and Supertest for automated tests.

## Project layout

- `src/` — React organizer screens, public event discovery and registration, API client, styles, and UI tests.
- `server/` — Express API, PostgreSQL repository, migration runner, and API tests.
- `server/migrations/` — idempotent PostgreSQL schema migrations.
- `scripts/` — local multi-process development launcher.
- `index.html`, `event-form.html` — organizer entrypoints; `public-events.html` and `public-event.html` — attendee discovery and registration.

## Install

Use Node.js 20.19+ (or 22.12+) and npm, then install dependencies:

```sh
npm install
```

## Configure PostgreSQL

Set `DATABASE_URL` to the PostgreSQL connection string for the app database. `.env.example` documents the local example settings: `PORT` chooses the Vite page port (default 5173), and `API_PORT` chooses the API port (default 3001). The setup command creates the named database when needed and applies all schema migrations:

```sh
npm run xofo:db-setup
```

## Run

Run the API and Vite page together for local development:

```sh
npm run xofo:dev
```

Open the page at the configured `PORT` (default 5173). Vite proxies `/api` requests to the API on `API_PORT` (default 3001). Public attendees can browse at `/public-events.html`; organizers retain the existing dashboard at `/`. To build the static UI:

```sh
npm run build
```

## Test and checks

```sh
npm test
npm run lint
npm run typecheck
npm run build
```
