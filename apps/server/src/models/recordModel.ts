import { randomBytes } from "node:crypto";
import type { Db } from "../db/pool";
import type { FieldType, ListQuery } from "../lib/records";

export type RecordRow = { id: string; data: Record<string, unknown>; created_at: Date; updated_at: Date };

export const recordView = (r: RecordRow) => ({ id: Number(r.id), ...r.data, createdAt: r.created_at.toISOString(), updatedAt: r.updated_at.toISOString() });

const COLUMN: Record<string, string> = { id: "id", createdAt: "created_at", updatedAt: "updated_at" };

export const recordModel = (db: Db) => ({
  async dataKey(projectId: string, rotate = false): Promise<string> {
    if (!rotate) {
      const r = (await db.query<{ data_key: string | null }>("SELECT data_key FROM projects WHERE id = $1", [projectId])).rows[0];
      if (r?.data_key) return r.data_key;
    }
    const key = `gd_${randomBytes(18).toString("base64url")}`;
    await db.query("UPDATE projects SET data_key = $2 WHERE id = $1", [projectId, key]);
    return key;
  },

  async list(projectId: string, collection: string, q: ListQuery, types: Map<string, FieldType>): Promise<{ rows: RecordRow[]; total: number }> {
    const vals: unknown[] = [projectId, collection];
    const where = ["project_id = $1", "collection = $2"];
    for (const [k, v] of q.filters) {
      vals.push(k, v);
      where.push(`data->>$${vals.length - 1} = $${vals.length}`);
    }
    let order: string;
    if (COLUMN[q.sort]) order = COLUMN[q.sort];
    else {
      vals.push(q.sort);
      const p = `$${vals.length}`;
      order = types.get(q.sort) === "number" ? `(CASE WHEN jsonb_typeof(data->${p}) = 'number' THEN (data->>${p})::numeric END)` : `data->>${p}`;
    }
    const dir = q.order === "asc" ? "ASC" : "DESC";
    const total = Number((await db.query<{ n: string }>(`SELECT count(*) AS n FROM app_records WHERE ${where.join(" AND ")}`, vals.slice(0, 2 + q.filters.length * 2))).rows[0].n);
    vals.push(q.limit, q.offset);
    const rows = (
      await db.query<RecordRow>(
        `SELECT id, data, created_at, updated_at FROM app_records WHERE ${where.join(" AND ")}
         ORDER BY ${order} ${dir} NULLS LAST, id ${dir} LIMIT $${vals.length - 1} OFFSET $${vals.length}`,
        vals,
      )
    ).rows;
    return { rows, total };
  },

  async get(projectId: string, collection: string, id: string): Promise<RecordRow | undefined> {
    if (!/^\d{1,18}$/.test(id)) return undefined;
    return (await db.query<RecordRow>("SELECT id, data, created_at, updated_at FROM app_records WHERE project_id = $1 AND collection = $2 AND id = $3", [projectId, collection, id])).rows[0];
  },

  async count(projectId: string, collection: string): Promise<number> {
    return Number((await db.query<{ n: string }>("SELECT count(*) AS n FROM app_records WHERE project_id = $1 AND collection = $2", [projectId, collection])).rows[0].n);
  },

  async counts(projectId: string): Promise<Map<string, { count: number; updatedAt: Date }>> {
    const r = await db.query<{ collection: string; n: string; last: Date }>(
      "SELECT collection, count(*) AS n, max(updated_at) AS last FROM app_records WHERE project_id = $1 GROUP BY collection",
      [projectId],
    );
    return new Map(r.rows.map((x) => [x.collection, { count: Number(x.n), updatedAt: x.last }]));
  },

  async create(projectId: string, collection: string, data: Record<string, unknown>): Promise<RecordRow> {
    return (
      await db.query<RecordRow>("INSERT INTO app_records (project_id, collection, data) VALUES ($1, $2, $3::jsonb) RETURNING id, data, created_at, updated_at", [
        projectId,
        collection,
        JSON.stringify(data),
      ])
    ).rows[0];
  },

  async update(projectId: string, collection: string, id: string, data: Record<string, unknown>, merge: boolean): Promise<RecordRow | undefined> {
    if (!/^\d{1,18}$/.test(id)) return undefined;
    return (
      await db.query<RecordRow>(
        `UPDATE app_records SET data = ${merge ? "data || $4::jsonb" : "$4::jsonb"}, updated_at = now()
         WHERE project_id = $1 AND collection = $2 AND id = $3 RETURNING id, data, created_at, updated_at`,
        [projectId, collection, id, JSON.stringify(data)],
      )
    ).rows[0];
  },

  async remove(projectId: string, collection: string, id: string): Promise<boolean> {
    if (!/^\d{1,18}$/.test(id)) return false;
    return ((await db.query("DELETE FROM app_records WHERE project_id = $1 AND collection = $2 AND id = $3", [projectId, collection, id])).rowCount ?? 0) > 0;
  },

  async clear(projectId: string, collection: string): Promise<number> {
    return (await db.query("DELETE FROM app_records WHERE project_id = $1 AND collection = $2", [projectId, collection])).rowCount ?? 0;
  },
});
