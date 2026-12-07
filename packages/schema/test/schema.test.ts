import { describe, expect, it } from "vitest";
import { blankSchema, permissionsFor, validateSchema, type AppSchema } from "../src";

const base = (): AppSchema => blankSchema("Uji");

describe("validateSchema", () => {
  it("proyek kosong valid", () => {
    expect(validateSchema(blankSchema("Kosong")).ok).toBe(true);
  });

  it("tipe komponen tidak dikenal ditolak", () => {
    const s = base() as any;
    s.screens[0].root.children = [{ type: "hologram" }];
    expect(validateSchema(s).ok).toBe(false);
  });

  it("source yang tidak ada ditolak", () => {
    const s = base();
    s.screens[0].root.children = [{ type: "donutChart", source: "tidakAda" }];
    const r = validateSchema(s);
    expect(r.ok).toBe(false);
  });

  it("navigasi ke layar yang tidak ada ditolak", () => {
    const s = base();
    s.screens[0].root.children = [{ type: "button", onPress: { action: "navigate", screen: "x" } }];
    expect(validateSchema(s).ok).toBe(false);
  });

  it("layar awal harus ada", () => {
    const s = base();
    s.app.initialScreen = "hilang";
    expect(validateSchema(s).ok).toBe(false);
  });

  it("sqlite tanpa field ditolak, dengan field valid", () => {
    const s = base();
    s.dataSources = [{ id: "notes", provider: "sqlite" }];
    expect(validateSchema(s).ok).toBe(false);
    s.dataSources = [{ id: "notes", provider: "sqlite", fields: [{ name: "title", type: "text" }] }];
    expect(validateSchema(s).ok).toBe(true);
  });

  it("nama field dengan karakter berbahaya ditolak", () => {
    const s = base();
    s.dataSources = [{ id: "notes", provider: "sqlite", fields: [{ name: "a; DROP TABLE x", type: "text" }] }];
    expect(validateSchema(s).ok).toBe(false);
  });

  it("kedalaman berlebihan ditolak", () => {
    const s = base();
    let node: any = { type: "stack", children: [] };
    const root = node;
    for (let i = 0; i < 30; i++) {
      const child = { type: "stack", children: [] };
      node.children.push(child);
      node = child;
    }
    s.screens[0].root = root;
    expect(validateSchema(s).ok).toBe(false);
  });
});

describe("permissionsFor", () => {
  it("scanQr meminta CAMERA dan memblokir sisanya", () => {
    const s = base();
    s.screens[0].root.children = [{ type: "scanQr" }];
    const p = permissionsFor(s);
    expect(p.required).toEqual(["android.permission.CAMERA"]);
    expect(p.blocked).toContain("android.permission.RECORD_AUDIO");
    expect(p.blocked).not.toContain("android.permission.CAMERA");
  });

  it("tanpa komponen sensitif, semua diblokir", () => {
    const p = permissionsFor(base());
    expect(p.required).toEqual([]);
    expect(p.blocked.length).toBeGreaterThan(5);
  });

  it("aksi notify meminta POST_NOTIFICATIONS", () => {
    const s = base();
    s.screens[0].root.children = [{ type: "button", onPress: { action: "notify", title: "a", body: "b" } }];
    expect(permissionsFor(s).required).toContain("android.permission.POST_NOTIFICATIONS");
  });
});

describe("fixtures", () => {
  it("dashboard valid", async () => {
    const { dashboardSchema } = await import("../src");
    const r = validateSchema(dashboardSchema());
    expect(r.ok ? [] : r.issues).toEqual([]);
  });
});

describe("REST api settings and request action", () => {
  it("accepts a full REST setup and rejects bad paths and non-REST requests", async () => {
    const { validateSchema, dashboardSchema } = await import("../src");
    const s: any = dashboardSchema();
    s.dataSources.push({ id: "orders", provider: "rest", url: "https://api.x.com/orders", api: { headers: { Authorization: "Bearer k" }, idField: "_id", update: { method: "PATCH" } } });
    s.screens[0].root.children.push({ type: "button", props: { label: "Pay" }, onPress: { action: "request", source: "orders", method: "POST", path: "/{item.id}/pay" } });
    expect(validateSchema(s).ok).toBe(true);
    s.dataSources[1].api.remove = { path: "http://plain/{id}" };
    s.screens[0].root.children.push({ type: "button", props: { label: "X" }, onPress: { action: "request", source: "transactions", method: "GET" } });
    const v = validateSchema(s);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.issues.map((i) => i.message)).toEqual(["Must start with https://", "Request needs a REST data source, transactions is not one"]);
  });
});
