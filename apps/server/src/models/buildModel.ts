import type { Db } from "../db/pool";

export type BuildRow = {
  id: string;
  project_id: string;
  platform: string;
  profile: string;
  mode: string;
  status: string;
  error_code: string | null;
  artifact_url: string | null;
  artifact_path: string | null;
  signing_sha1?: string | null;
  target: unknown;
  log: string;
  created_at: Date;
  started_at: Date | null;
  finished_at: Date | null;
};

const COLS = "id, project_id, platform, profile, mode, status, error_code, artifact_url, artifact_path, signing_sha1, target, log, created_at, started_at, finished_at";

export const buildModel = (db: Db) => ({
  async create(b: { projectId: string; platform: string; profile: string; mode: string; target: unknown; schema: unknown }) {
    return (
      await db.query<BuildRow>(
        `INSERT INTO builds (project_id, platform, profile, mode, target, schema_snapshot)
         VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb) RETURNING ${COLS}`,
        [b.projectId, b.platform, b.profile, b.mode, JSON.stringify(b.target), JSON.stringify(b.schema)],
      )
    ).rows[0];
  },
  async byId(id: string): Promise<BuildRow | undefined> {
    return (await db.query<BuildRow>(`SELECT ${COLS} FROM builds WHERE id = $1`, [id])).rows[0];
  },
  async listByProject(projectId: string, limit = 50): Promise<BuildRow[]> {
    return (
      await db.query<BuildRow>(`SELECT ${COLS} FROM builds WHERE project_id = $1 ORDER BY created_at DESC LIMIT $2`, [projectId, limit])
    ).rows;
  },
  async artifact(id: string) {
    return (
      await db.query<{ id: string; artifact_url: string | null; artifact_path: string | null; created_at: Date; slug: string }>(
        "SELECT b.id, b.artifact_url, b.artifact_path, b.created_at, p.slug FROM builds b JOIN projects p ON p.id = b.project_id WHERE b.id = $1",
        [id],
      )
    ).rows[0];
  },
  async logSnapshot(id: string) {
    return (
      await db.query<{ log: string; seq: string; status: string; error_code: string | null }>(
        "SELECT log, log_seq AS seq, status, error_code FROM builds WHERE id = $1",
        [id],
      )
    ).rows[0];
  },
  async cancel(id: string): Promise<boolean> {
    const r = await db.query(
      "UPDATE builds SET status = 'canceled', finished_at = now() WHERE id = $1 AND status IN ('queued','running')",
      [id],
    );
    return (r.rowCount ?? 0) > 0;
  },
});
