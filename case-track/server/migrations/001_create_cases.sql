-- CaseTrack v0.1 initial migration
-- Creates the single-resource `cases` table with PostgreSQL-level constraints.

CREATE TABLE IF NOT EXISTS cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(120) NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  priority TEXT NOT NULL DEFAULT 'medium',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT cases_title_not_blank CHECK (length(btrim(title)) > 0),
  CONSTRAINT cases_title_max_length CHECK (length(btrim(title)) <= 120),
  CONSTRAINT cases_description_max_length
    CHECK (description IS NULL OR length(description) <= 2000),
  CONSTRAINT cases_status_valid CHECK (status IN ('open', 'in progress', 'closed')),
  CONSTRAINT cases_priority_valid CHECK (priority IN ('low', 'medium', 'high')),
  CONSTRAINT cases_updated_at_not_before_created CHECK (updated_at >= created_at)
);

CREATE INDEX IF NOT EXISTS cases_status_idx ON cases (status);
CREATE INDEX IF NOT EXISTS cases_created_at_idx ON cases (created_at DESC);

-- Least-privilege grants for the runtime application role, when it exists.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'casetrack_app') THEN
    GRANT SELECT, INSERT, UPDATE ON cases TO casetrack_app;
  END IF;
END
$$;
