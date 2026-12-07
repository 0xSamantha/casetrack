-- Runs once when the Docker Compose PostgreSQL volume is first created.
-- Creates a least-privilege application role used by the API at runtime.
-- Credentials below are LOCAL DEV ONLY placeholders, not real secrets.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'casetrack_app') THEN
    CREATE ROLE casetrack_app LOGIN PASSWORD 'casetrack_app';
  END IF;

  EXECUTE format('GRANT CONNECT ON DATABASE %I TO casetrack_app', current_database());
  EXECUTE 'GRANT USAGE ON SCHEMA public TO casetrack_app';
END
$$;
