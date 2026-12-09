import type { Db } from "../db/pool";

export type ProjectRow = {
  id: string;
  slug: string;
  name: string;
  android_package: string;
  eas_project_id: string | null;
  target: unknown;
  schema: unknown;
  branding: unknown;
  data_key?: string | null;
  published_at: Date | null;
  version: number;
  created_at: Date;
  updated_at: Date;
};

export type ProjectPatch = Partial<{
  name: string;
  android_package: string;
  eas_project_id: string | null;
  target: unknown;
  schema: unknown;
  branding: unknown;
}>;

const json = (v: unknown) => JSON.stringify(v);

export const projectModel = (db: Db) => ({
  async list(): Promise<ProjectRow[]> {
    return (await db.query<ProjectRow>("SELECT * FROM projects ORDER BY updated_at DESC")).rows;
  },
  async byId(id: string): Promise<ProjectRow | undefined> {
    return (await db.query<ProjectRow>("SELECT * FROM projects WHERE id = $1", [id])).rows[0];
  },
  async bySlug(slug: string): Promise<ProjectRow | undefined> {
    return (await db.query<ProjectRow>("SELECT * FROM projects WHERE slug = $1", [slug])).rows[0];
  },
  async create(p: { slug: string; name: string; androidPackage: string; target: unknown; schema: unknown }) {
    return (
      await db.query<ProjectRow>(
        "INSERT INTO projects (slug, name, android_package, target, schema) VALUES ($1,$2,$3,$4::jsonb,$5::jsonb) RETURNING *",
        [p.slug, p.name, p.androidPackage, json(p.target), json(p.schema)],
      )
    ).rows[0];
  },
  async update(id: string, patch: ProjectPatch): Promise<ProjectRow | undefined> {
    const sets: string[] = [];
    const vals: unknown[] = [];
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) continue;
      const isJson = k === "target" || k === "schema" || k === "branding";
      vals.push(isJson ? json(v) : v);
      sets.push(`${k} = $${vals.length}${isJson ? "::jsonb" : ""}`);
    }
    if (!sets.length) return this.byId(id);
    vals.push(id);
    return (
      await db.query<ProjectRow>(
        `UPDATE projects SET ${sets.join(", ")}, version = version + 1, updated_at = now() WHERE id = $${vals.length} RETURNING *`,
        vals,
      )
    ).rows[0];
  },
  async publish(id: string): Promise<ProjectRow | undefined> {
    return (
      await db.query<ProjectRow>("UPDATE projects SET published_at = now(), updated_at = now() WHERE id = $1 RETURNING *", [id])
    ).rows[0];
  },
  async remove(id: string): Promise<boolean> {
    return ((await db.query("DELETE FROM projects WHERE id = $1", [id])).rowCount ?? 0) > 0;
  },
});
