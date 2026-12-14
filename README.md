# EventNest

EventNest is an organizer-facing community events manager. Organizers can create, browse, search, update, and delete events, with validation and persistent PostgreSQL storage.

## Technology

- React and TypeScript with Vite for the web application.
- Node.js, Express, TypeScript, and `pg` for the event API.
- PostgreSQL for event persistence.
- Vitest, Testing Library, and Supertest for automated tests.

## Project layout

- `src/` — React event list, create/edit form, API client, and UI tests.
- `server/` — Express API, PostgreSQL repository, migration, and API tests.
- `server/migrations/` — SQL schema migration.
- `index.html`, `event-form.html` — approved organizer list and form page entrypoints.

## Install

Use Node.js 20.19+ (or 22.12+) and npm, then install dependencies:

```sh
npm install
```

## Configure PostgreSQL

Create a PostgreSQL database and set `DATABASE_URL` to its connection string in the API process environment. `PORT` optionally chooses the API port (defaults to 3001). `.env.example` documents these settings; copy it to a local `.env` and replace the connection string for local use. `.env` is ignored by git.

Apply the schema before starting the API:

```sh
npm run db:migrate
```

## Run

Start the API in one terminal:

```sh
npm start
```

Start the Vite development server in another terminal:

```sh
npm run dev
```

Open the URL Vite prints. It proxies `/api` requests to the API port configured by `PORT` (defaults to 3001). To build the static UI:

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
