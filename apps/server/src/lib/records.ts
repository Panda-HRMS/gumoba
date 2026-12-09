/** Pure helpers for the built-in data API: field checks, query parsing, seed values. */

export type FieldType = "text" | "number" | "boolean" | "date" | "image";
export type FieldDef = { name: string; type: FieldType };

export const COLLECTION_RE = /^[A-Za-z][A-Za-z0-9_]{0,59}$/;
const FIELD_RE = /^[A-Za-z_][A-Za-z0-9_]{0,59}$/;
const RESERVED = new Set(["id", "createdAt", "updatedAt"]);
export const MAX_RECORDS = 50_000;

export type Issue = { path: string; message: string };

/**
 * Checks a body against the table's fields. Known fields must have the right type (numbers in
 * text form like "12" are turned into numbers). Unknown fields are kept, so an API can grow
 * before the design does. id, createdAt and updatedAt are set by the server and dropped.
 */
export function cleanRecord(body: unknown, fields: FieldDef[], partial: boolean): { ok: true; data: Record<string, unknown> } | { ok: false; issues: Issue[] } | { ok: false; notObject: true } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, notObject: true };
  const byName = new Map(fields.map((f) => [f.name, f.type]));
  const data: Record<string, unknown> = {};
  const issues: Issue[] = [];
  for (const [k, v] of Object.entries(body as Record<string, unknown>)) {
    if (RESERVED.has(k)) continue;
    if (!FIELD_RE.test(k)) {
      issues.push({ path: k, message: "Field names use letters, digits and _" });
      continue;
    }
    const type = byName.get(k);
    if (v === null || !type) {
      data[k] = v;
      continue;
    }
    if (type === "number") {
      const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
      if (typeof n === "number" && Number.isFinite(n)) data[k] = n;
      else issues.push({ path: k, message: "Must be a number" });
    } else if (type === "boolean") {
      if (typeof v === "boolean") data[k] = v;
      else if (v === "true" || v === "false") data[k] = v === "true";
      else issues.push({ path: k, message: "Must be true or false" });
    } else if (type === "date") {
      if (typeof v === "string" && !Number.isNaN(Date.parse(v))) data[k] = v;
      else issues.push({ path: k, message: "Must be a date like 2026-12-20 or 2026-12-20T09:30:00Z" });
    } else {
      if (typeof v === "string" || typeof v === "number") data[k] = String(v);
      else issues.push({ path: k, message: "Must be text" });
    }
  }
  if (!partial && !Object.keys(data).length && !issues.length) issues.push({ path: "", message: "The record has no fields" });
  return issues.length ? { ok: false, issues } : { ok: true, data };
}

export type ListQuery = { limit: number; offset: number; sort: string; order: "asc" | "desc"; filters: [string, string][] };

/** ?limit=20&offset=40&sort=date&order=asc&status=confirmed */
export function parseListQuery(q: Record<string, unknown>): ListQuery | Issue[] {
  const issues: Issue[] = [];
  const num = (k: string, def: number, max: number) => {
    if (q[k] === undefined) return def;
    const n = Number(q[k]);
    if (!Number.isInteger(n) || n < 0) {
      issues.push({ path: k, message: "Must be a whole number, 0 or more" });
      return def;
    }
    return Math.min(n, max);
  };
  const limit = num("limit", 100, 500);
  const offset = num("offset", 0, 1_000_000);
  const sort = String(q.sort ?? "id");
  if (!FIELD_RE.test(sort)) issues.push({ path: "sort", message: "Must be a field name" });
  const order = String(q.order ?? (q.sort ? "asc" : "desc")).toLowerCase();
  if (order !== "asc" && order !== "desc") issues.push({ path: "order", message: "Must be asc or desc" });
  const filters: [string, string][] = [];
  for (const [k, v] of Object.entries(q)) {
    if (["limit", "offset", "sort", "order"].includes(k)) continue;
    if (!FIELD_RE.test(k)) {
      issues.push({ path: k, message: "Unknown query option" });
      continue;
    }
    filters.push([k, Array.isArray(v) ? String(v[0]) : String(v)]);
  }
  return issues.length ? issues : { limit, offset, sort, order: order as "asc" | "desc", filters };
}

/** "$daysAgo:3" → the date three days ago, "$daysAhead:2" → in two days (YYYY-MM-DD). */
export function seedValue(v: unknown, now = new Date()): unknown {
  if (typeof v !== "string") return v;
  const m = /^\$days(Ago|Ahead):(\d+)$/.exec(v);
  if (!m) return v;
  const d = new Date(now);
  d.setUTCDate(d.getUTCDate() + (m[1] === "Ago" ? -1 : 1) * Number(m[2]));
  return d.toISOString().slice(0, 10);
}
