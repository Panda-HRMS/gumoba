import type { Db } from "../db/pool";

export type MediaRow = { id: string; project_id: string; name: string; mime: string; size: number; created_at: Date };

export const mediaModel = (db: Db) => ({
  async list(projectId: string): Promise<MediaRow[]> {
    return (await db.query<MediaRow>("SELECT id, project_id, name, mime, size, created_at FROM project_media WHERE project_id = $1 ORDER BY created_at DESC", [projectId])).rows;
  },
  async add(projectId: string, name: string, mime: string, data: Buffer): Promise<MediaRow> {
    return (
      await db.query<MediaRow>(
        "INSERT INTO project_media (project_id, name, mime, data, size) VALUES ($1, $2, $3, $4, $5) RETURNING id, project_id, name, mime, size, created_at",
        [projectId, name, mime, data, data.length],
      )
    ).rows[0];
  },
  async meta(id: string): Promise<MediaRow | undefined> {
    return (await db.query<MediaRow>("SELECT id, project_id, name, mime, size, created_at FROM project_media WHERE id = $1", [id])).rows[0];
  },
  /** Reads part of a file, so video and audio can stream with Range requests. Postgres substring is 1-based. */
  async slice(id: string, start: number, length: number): Promise<Buffer | undefined> {
    return (await db.query<{ part: Buffer }>("SELECT substring(data FROM $2 FOR $3) AS part FROM project_media WHERE id = $1", [id, start + 1, length])).rows[0]?.part;
  },
  async remove(projectId: string, id: string): Promise<boolean> {
    return ((await db.query("DELETE FROM project_media WHERE project_id = $1 AND id = $2", [projectId, id])).rowCount ?? 0) > 0;
  },
});
