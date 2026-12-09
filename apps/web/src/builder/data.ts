import type { AppSchema, DataSource } from "@builder/schema";

export type Row = Record<string, any>;
export type Ctx = { item?: Row; form?: Row; params?: Row };
type Field = { name: string; type: string };

function resolveSeed(v: unknown): unknown {
  if (typeof v !== "string") return v;
  // "$daysAgo:3" or "$daysAhead:2" become a date relative to today.
  const m = /^\$days(Ago|Ahead):(\d+)$/.exec(v);
  if (!m) return v;
  return new Date(Date.now() + (m[1] === "Ago" ? -1 : 1) * Number(m[2]) * 86_400_000).toISOString().slice(0, 10);
}

export function rowsOf(schema: AppSchema, id?: string): Row[] {
  const s = schema.dataSources.find((d) => d.id === id);
  return (s?.seed ?? []).map((r, i) => ({ id: i + 1, ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, resolveSeed(v)])) }));
}

export function fieldsOf(source?: DataSource): Field[] {
  if (!source) return [];
  if (source.fields?.length) return source.fields;
  return Object.keys(source.seed?.[0] ?? {}).map((name) => ({ name, type: "text" }));
}

export function guess(source?: DataSource) {
  const f = fieldsOf(source);
  const texts = f.filter((x) => x.type === "text");
  return {
    title: texts[0]?.name ?? f[0]?.name ?? "title",
    category: texts[texts.length - 1]?.name ?? f[0]?.name ?? "category",
    value: f.find((x) => x.type === "number")?.name,
    date: f.find((x) => x.type === "date")?.name ?? "date",
  };
}

export function sampleSource(id = "sample"): DataSource {
  const r = (title: string, category: string, amount: number, days: number) => ({ title, category, amount, date: `$daysAgo:${days}` });
  return {
    id,
    provider: "sqlite",
    fields: [
      { name: "title", type: "text", required: true },
      { name: "category", type: "text" },
      { name: "amount", type: "number" },
      { name: "date", type: "date" },
    ],
    seed: [
      r("Groceries", "Food", 950_000, 26),
      r("Fuel", "Transport", 150_000, 22),
      r("Internet", "Bills", 350_000, 18),
      r("Electricity", "Bills", 420_000, 14),
      r("Coffee", "Food", 45_000, 10),
      r("Cinema", "Fun", 100_000, 6),
      r("Ride hailing", "Transport", 38_000, 3),
      r("Lunch", "Food", 65_000, 1),
    ],
  };
}

export function pick(obj: unknown, path: string): any {
  return path.split(".").reduce<any>((o, k) => (o == null ? undefined : o[k]), obj);
}

export function bind(value: unknown, ctx: Ctx): any {
  if (typeof value !== "string" || !value.startsWith("$")) return value;
  const [head, ...rest] = value.slice(1).split(".");
  const root = head === "item" ? ctx.item : head === "form" ? ctx.form : head === "params" ? ctx.params : undefined;
  return rest.length ? pick(root, rest.join(".")) : root;
}

export function bindText(value: unknown, ctx: Ctx): string {
  const r = bind(value, ctx);
  if (r == null) return typeof value === "string" && value.startsWith("$") ? `{${value.slice(1)}}` : "";
  return String(r);
}

export function filterRows(rows: Row[], where?: Row) {
  return where ? rows.filter((r) => Object.entries(where).every(([k, v]) => r[k] === v)) : rows;
}

export function aggregate(rows: Row[], field: string | undefined, kind = "sum"): number {
  if (kind === "count") return rows.length;
  const nums = rows.map((r) => Number(field ? r[field] : 0)).filter(Number.isFinite);
  if (!nums.length) return 0;
  const sum = nums.reduce((a, b) => a + b, 0);
  if (kind === "avg") return sum / nums.length;
  if (kind === "max") return Math.max(...nums);
  if (kind === "min") return Math.min(...nums);
  return sum;
}

export const bucket = (v: unknown, kind?: string) => {
  const s = String(v ?? "-");
  return kind === "month" ? s.slice(0, 7) : kind === "day" ? s.slice(0, 10) : s;
};

export function groupBy(rows: Row[], label: string, value?: string, kind = "sum", dateBucket?: string) {
  const g = new Map<string, Row[]>();
  for (const r of rows) {
    const k = bucket(r[label], dateBucket);
    g.set(k, [...(g.get(k) ?? []), r]);
  }
  return [...g].map(([l, rs]) => ({ label: l, value: aggregate(rs, value, kind) }));
}

export function formatNumber(n: number, format?: string) {
  const fixed = Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 100) / 100;
  const text = new Intl.NumberFormat("id-ID").format(fixed);
  return format === "currency" ? `Rp ${text}` : format === "percent" ? `${text}%` : text;
}

export function compact(n: number, format?: string) {
  const abs = Math.abs(n);
  const short = abs >= 1e9 ? `${+(n / 1e9).toFixed(1)}B` : abs >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : abs >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : formatNumber(n);
  return format === "currency" ? `Rp ${short}` : format === "percent" ? `${short}%` : short;
}

export function areaPoints(rows: Row[], p: Row) {
  const y = p.yField ?? "value";
  const signed = p.signField ? rows.map((r) => ({ ...r, [y]: (r[p.signField] === p.negativeWhen ? -1 : 1) * Number(r[y] ?? 0) })) : rows;
  let pts = groupBy(filterRows(signed, p.where), p.xField ?? "date", y, p.aggregate ?? "sum", p.dateBucket ?? "day").sort((a, b) =>
    a.label.localeCompare(b.label),
  );
  if (p.cumulative) {
    let run = Number(p.startValue ?? 0);
    pts = pts.map((pt) => ({ ...pt, value: (run += pt.value) }));
  }
  if (p.lastDays) {
    const since = new Date(Date.now() - Number(p.lastDays) * 86_400_000).toISOString().slice(0, 10);
    pts = pts.filter((pt) => pt.label >= since);
  }
  return pts;
}

export function ident(text: string, fallback = "data") {
  const s = text.trim().replace(/[^A-Za-z0-9_]/g, "_").replace(/^([0-9])/, "_$1").slice(0, 63);
  return s || fallback;
}
