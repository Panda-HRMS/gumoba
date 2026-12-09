import type { AssetKind } from "@builder/models";
import type { Db } from "../db/pool";

export type AssetMeta = { kind: AssetKind; mime: string; width: number | null; height: number | null; size: number; updated_at: Date };

export const assetModel = (db: Db) => ({
  async list(projectId: string): Promise<AssetMeta[]> {
    return (
      await db.query<AssetMeta>(
        "SELECT kind, mime, width, height, octet_length(data) AS size, updated_at FROM project_assets WHERE project_id = $1 ORDER BY kind",
        [projectId],
      )
    ).rows;
  },
  async get(projectId: string, kind: AssetKind): Promise<{ mime: string; data: Buffer; updated_at: Date } | undefined> {
    return (await db.query("SELECT mime, data, updated_at FROM project_assets WHERE project_id = $1 AND kind = $2", [projectId, kind])).rows[0];
  },
  async put(projectId: string, kind: AssetKind, mime: string, data: Buffer, width: number | null, height: number | null): Promise<void> {
    await db.query(
      `INSERT INTO project_assets (project_id, kind, mime, data, width, height) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (project_id, kind) DO UPDATE SET mime = $3, data = $4, width = $5, height = $6, updated_at = now()`,
      [projectId, kind, mime, data, width, height],
    );
  },
  async remove(projectId: string, kind: AssetKind): Promise<boolean> {
    return ((await db.query("DELETE FROM project_assets WHERE project_id = $1 AND kind = $2", [projectId, kind])).rowCount ?? 0) > 0;
  },
});
