import type { Db } from "./pool";

const MIGRATIONS: { id: number; sql: string }[] = [
  {
    id: 1,
    sql: `
CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'admin',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  android_package text NOT NULL,
  eas_project_id text,
  target jsonb NOT NULL,
  schema jsonb NOT NULL,
  published_at timestamptz,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE builds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  platform text NOT NULL,
  profile text NOT NULL,
  mode text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  error_code text,
  artifact_url text,
  artifact_path text,
  target jsonb NOT NULL,
  schema_snapshot jsonb NOT NULL,
  log text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz
);
CREATE INDEX builds_queue_idx ON builds (status, created_at);
CREATE INDEX builds_project_idx ON builds (project_id, created_at DESC);
CREATE TABLE settings (
  key text PRIMARY KEY,
  value_enc text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);`,
  },
  {
    id: 2,
    sql: `
ALTER TABLE builds ADD COLUMN log_seq bigint NOT NULL DEFAULT 0;
UPDATE builds SET log_seq = length(log);
CREATE OR REPLACE FUNCTION builds_notify_status() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    PERFORM pg_notify('build_status', json_build_object('id', NEW.id, 'projectId', NEW.project_id, 'status', NEW.status, 'errorCode', NEW.error_code)::text);
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    PERFORM pg_notify('build_status', json_build_object('id', NEW.id, 'projectId', NEW.project_id, 'status', NEW.status, 'errorCode', NEW.error_code)::text);
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER builds_status_notify AFTER INSERT OR UPDATE OF status ON builds
  FOR EACH ROW EXECUTE FUNCTION builds_notify_status();`,
  },
  {
    id: 3,
    sql: `
CREATE TABLE system_state (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);`,
  },
  {
    id: 4,
    sql: `
CREATE TABLE api_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  prefix text NOT NULL,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);`,
  },
  {
    id: 5,
    sql: `ALTER TABLE builds ADD COLUMN signing_sha1 text;`,
  },
  {
    id: 6,
    sql: `
ALTER TABLE projects ADD COLUMN branding jsonb;
CREATE TABLE project_assets (
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('logo', 'icon', 'adaptive', 'splash')),
  mime text NOT NULL,
  data bytea NOT NULL,
  width int,
  height int,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, kind)
);`,
  },
  {
    id: 7,
    sql: `
ALTER TABLE projects ADD COLUMN data_key text;
CREATE TABLE app_records (
  id bigserial PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  collection text NOT NULL,
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX app_records_lookup ON app_records (project_id, collection, id);`,
  },
  {
    // The built-in data API was removed again; apps call your own API instead.
    id: 8,
    sql: `
DROP TABLE IF EXISTS app_records;
ALTER TABLE projects DROP COLUMN IF EXISTS data_key;`,
  },
  {
    // Pictures, videos and sounds uploaded for an app's screens.
    id: 9,
    sql: `
CREATE TABLE IF NOT EXISTS project_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name text NOT NULL,
  mime text NOT NULL,
  data bytea NOT NULL,
  size integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS project_media_project ON project_media (project_id, created_at DESC);`,
  },
];

export async function migrate(db: Db): Promise<void> {
  const c = await db.connect();
  try {
    await c.query("SELECT pg_advisory_lock(4242)");
    await c.query("CREATE TABLE IF NOT EXISTS _migrations (id int PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
    const done = new Set((await c.query<{ id: number }>("SELECT id FROM _migrations")).rows.map((r) => r.id));
    for (const m of MIGRATIONS) {
      if (done.has(m.id)) continue;
      await c.query("BEGIN");
      try {
        await c.query(m.sql);
        await c.query("INSERT INTO _migrations (id) VALUES ($1)", [m.id]);
        await c.query("COMMIT");
      } catch (e) {
        await c.query("ROLLBACK");
        throw e;
      }
    }
  } finally {
    await c.query("SELECT pg_advisory_unlock(4242)").catch(() => undefined);
    c.release();
  }
}
