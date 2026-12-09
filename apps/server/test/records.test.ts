import { describe, expect, it } from "vitest";
import { cleanRecord, parseListQuery, seedValue } from "../src/lib/records";

const fields = [
  { name: "name", type: "text" as const },
  { name: "guests", type: "number" as const },
  { name: "paid", type: "boolean" as const },
  { name: "date", type: "date" as const },
];

describe("cleanRecord", () => {
  it("keeps good values, converts numeric text, and drops server fields", () => {
    const r = cleanRecord({ id: 9, createdAt: "x", name: "Ana", guests: "3", paid: "true", date: "2026-12-20", note: "window seat" }, fields, false);
    expect(r).toEqual({ ok: true, data: { name: "Ana", guests: 3, paid: true, date: "2026-12-20", note: "window seat" } });
  });
  it("reports every wrong field", () => {
    const r = cleanRecord({ guests: "many", paid: "yes", date: "soon", name: { a: 1 } }, fields, false);
    expect(r.ok).toBe(false);
    if (!r.ok && "issues" in r) expect(r.issues.map((i) => i.path)).toEqual(["guests", "paid", "date", "name"]);
  });
  it("rejects arrays and empty records", () => {
    expect(cleanRecord([1], fields, false)).toEqual({ ok: false, notObject: true });
    expect(cleanRecord({}, fields, false).ok).toBe(false);
    expect(cleanRecord({}, fields, true).ok).toBe(true);
  });
});

describe("parseListQuery", () => {
  it("reads paging, sorting and filters", () => {
    expect(parseListQuery({ limit: "20", offset: "40", sort: "date", order: "asc", status: "confirmed" })).toEqual({
      limit: 20, offset: 40, sort: "date", order: "asc", filters: [["status", "confirmed"]],
    });
    expect(parseListQuery({})).toEqual({ limit: 100, offset: 0, sort: "id", order: "desc", filters: [] });
    expect(parseListQuery({ limit: "9999" })).toMatchObject({ limit: 500 });
  });
  it("rejects bad options", () => {
    expect(Array.isArray(parseListQuery({ limit: "-1" }))).toBe(true);
    expect(Array.isArray(parseListQuery({ order: "sideways" }))).toBe(true);
    expect(Array.isArray(parseListQuery({ "drop table": "1" }))).toBe(true);
  });
});

describe("seedValue", () => {
  it("turns day offsets into dates", () => {
    const now = new Date("2026-12-09T10:00:00Z");
    expect(seedValue("$daysAhead:2", now)).toBe("2026-12-11");
    expect(seedValue("$daysAgo:1", now)).toBe("2026-12-08");
    expect(seedValue("hello", now)).toBe("hello");
  });
});
