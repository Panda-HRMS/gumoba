import type { NodeCtx, Row } from "../types";

export function pick(obj: unknown, path: string): any {
  return path.split(".").reduce<any>((o, k) => (o == null ? undefined : o[k]), obj);
}

export function bind(value: unknown, ctx: NodeCtx): any {
  if (typeof value !== "string" || !value.startsWith("$")) return value;
  const [head, ...rest] = value.slice(1).split(".");
  const root = head === "item" ? ctx.item : head === "params" ? ctx.params : head === "form" ? ctx.form : undefined;
  return rest.length ? pick(root, rest.join(".")) : root;
}

/** Fills {item.id}, {params.x} and {form.x} inside a string, for example an API path. */
export function fillTemplate(text: string, ctx: NodeCtx): string {
  return text.replace(/\{(item|params|form)\.([A-Za-z0-9_.]+)\}/g, (_, head: string, path: string) => {
    const v = bind(`$${head}.${path}`, ctx);
    return v == null ? "" : encodeURIComponent(String(v));
  });
}

export function bindAll(values: Row | undefined, ctx: NodeCtx): Row {
  return Object.fromEntries(Object.entries(values ?? {}).map(([k, v]) => [k, bind(v, ctx)]));
}

export function aggregate(rows: Row[], field: string | undefined, kind: "sum" | "count" | "avg" | "max" | "min" = "sum"): number {
  if (kind === "count") return rows.length;
  const nums = rows.map((r) => Number(field ? r[field] : 0)).filter((n) => Number.isFinite(n));
  if (!nums.length) return 0;
  const sum = nums.reduce((a, b) => a + b, 0);
  if (kind === "avg") return sum / nums.length;
  if (kind === "max") return Math.max(...nums);
  if (kind === "min") return Math.min(...nums);
  return sum;
}

export function filterRows(rows: Row[], where?: Row): Row[] {
  if (!where) return rows;
  return rows.filter((r) => Object.entries(where).every(([k, v]) => r[k] === v));
}

export function bucket(value: unknown, kind?: "day" | "month"): string {
  const s = String(value ?? "-");
  if (kind === "month") return s.slice(0, 7);
  if (kind === "day") return s.slice(0, 10);
  return s;
}

export function groupBy(
  rows: Row[],
  labelField: string,
  valueField: string | undefined,
  kind: "sum" | "count" | "avg" = "sum",
  dateBucket?: "day" | "month",
) {
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const key = bucket(r[labelField], dateBucket);
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  return [...groups].map(([label, rs]) => ({ label, value: aggregate(rs, valueField, kind) }));
}

export function formatNumber(n: number, format?: string): string {
  const fixed = Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 100) / 100;
  const text = new Intl.NumberFormat("id-ID").format(fixed);
  if (format === "currency") return `Rp ${text}`;
  if (format === "percent") return `${text}%`;
  return text;
}

export function compact(n: number, format?: string): string {
  const abs = Math.abs(n);
  const short = abs >= 1e9 ? `${+(n / 1e9).toFixed(1)}B` : abs >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : abs >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : formatNumber(n);
  return format === "currency" ? `Rp ${short}` : format === "percent" ? `${short}%` : short;
}
