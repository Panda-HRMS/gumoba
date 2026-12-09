import { randomBytes } from "node:crypto";
import type { Pool } from "pg";

export type Job = {
  id: string;
  project_id: string;
  platform: string;
  profile: "development" | "preview" | "production";
  mode: "eas-cloud" | "local" | "gradle";
  target: unknown;
  schema_snapshot: unknown;
};

export type ProjectInfo = { slug: string; name: string; android_package: string; eas_project_id: string | null; branding: unknown; data_key: string };

export async function claim(db: Pool): Promise<Job | undefined> {
  const r = await db.query<Job>(
    `UPDATE builds SET status = 'running', started_at = now()
     WHERE id = (SELECT id FROM builds WHERE status = 'queued' ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1)
     RETURNING id, project_id, platform, profile, mode, target, schema_snapshot`,
  );
  return r.rows[0];
}

export async function requeueStale(db: Pool): Promise<void> {
  await db.query("UPDATE builds SET status = 'queued', started_at = NULL WHERE status = 'running'");
}

export async function project(db: Pool, id: string): Promise<ProjectInfo> {
  // Apps send the data key to the built-in data API, so make sure there is one before building.
  const r = await db.query<ProjectInfo>(
    `UPDATE projects SET data_key = COALESCE(data_key, $2) WHERE id = $1
     RETURNING slug, name, android_package, eas_project_id, branding, data_key`,
    [id, `gd_${randomBytes(18).toString("base64url")}`],
  );
  if (!r.rows[0]) throw new Error("app not found");
  return r.rows[0];
}

export async function isCanceled(db: Pool, id: string): Promise<boolean> {
  return (await db.query("SELECT 1 FROM builds WHERE id = $1 AND status = 'canceled'", [id])).rowCount === 1;
}

const PIECE = 1800;

export async function appendLog(db: Pool, id: string, text: string): Promise<void> {
  const r = await db.query<{ seq: string }>(
    "UPDATE builds SET log = right(log || $2, 200000), log_seq = log_seq + length($2) WHERE id = $1 RETURNING log_seq AS seq",
    [id, text],
  );
  if (!r.rows[0]) return;
  let end = Number(r.rows[0].seq) - [...text].length;
  for (let i = 0; i < text.length; i += PIECE) {
    const chunk = text.slice(i, i + PIECE);
    end += [...chunk].length;
    await db.query("SELECT pg_notify('build_log', $1)", [JSON.stringify({ id, end, chunk })]);
  }
}

export async function finish(
  db: Pool,
  id: string,
  r: { status: "done" | "failed"; errorCode?: string; artifactUrl?: string; artifactPath?: string },
): Promise<void> {
  await db.query(
    `UPDATE builds SET status = $2, error_code = $3, artifact_url = $4, artifact_path = $5, finished_at = now()
     WHERE id = $1 AND status = 'running'`,
    [id, r.status, r.errorCode ?? null, r.artifactUrl ?? null, r.artifactPath ?? null],
  );
}

/** The generated app icon, adaptive icon and splash images uploaded in the panel. */
export async function assets(db: Pool, projectId: string): Promise<{ kind: string; data: Buffer }[]> {
  return (await db.query("SELECT kind, data FROM project_assets WHERE project_id = $1 AND kind IN ('icon', 'adaptive', 'splash')", [projectId])).rows;
}

export async function setSigningSha1(db: Pool, id: string, sha1: string): Promise<void> {
  await db.query("UPDATE builds SET signing_sha1 = $2 WHERE id = $1", [id, sha1]);
}

export async function setting(db: Pool, key: string): Promise<string | undefined> {
  return (await db.query<{ value_enc: string }>("SELECT value_enc FROM settings WHERE key = $1", [key])).rows[0]?.value_enc;
}
