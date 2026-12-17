CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title varchar(100) NOT NULL,
  description text NOT NULL DEFAULT '',
  event_date date NOT NULL,
  start_time time NOT NULL,
  venue varchar(160) NOT NULL,
  capacity integer NOT NULL CHECK (capacity > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS confirmed_attendees integer NOT NULL DEFAULT 0 CHECK (confirmed_attendees >= 0);

CREATE INDEX IF NOT EXISTS events_event_date_idx ON events (event_date, start_time);
