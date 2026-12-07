import { beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { buildApp } from "../src/app";
import { loadConfig } from "../src/config";

process.env.NODE_ENV = "test";

const env = {
  DATABASE_URL: "postgres://x:x@127.0.0.1:1/x",
  JWT_SECRET: "test-secret-test-secret-test-secret",
  SECRET_ENCRYPTION_KEY: randomBytes(32).toString("base64"),
  AVAILABLE_SDKS: "58,99,10",
} as NodeJS.ProcessEnv;

describe("config", () => {
  it("menyaring SDK yang tidak dikenal", () => {
    expect(loadConfig(env).availableSdks).toEqual(["58"]);
  });
  it("env wajib", () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/);
  });
});

describe("http tanpa DB", () => {
  const app = buildApp({ db: {} as never, config: loadConfig(env) });
  beforeAll(() => app.ready());

  it("health", async () => {
    const r = await app.inject({ url: "/health" });
    expect(r.json()).toEqual({ ok: true });
  });

  it("rute terlindungi tanpa token ditolak", async () => {
    for (const url of ["/api/projects", "/api/dashboard", "/api/system", "/api/settings"]) {
      expect((await app.inject({ url })).statusCode).toBe(401);
    }
  });

  it("login dengan body tidak valid -> 400", async () => {
    const r = await app.inject({ method: "POST", url: "/api/auth/login", payload: { email: "x", password: "1" } });
    expect(r.statusCode).toBe(400);
    expect(r.json().error.code).toBe("VALIDATION");
  });

  it("viewer tidak boleh membuat proyek", async () => {
    const token = app.jwt.sign({ sub: "u1", role: "viewer" });
    const r = await app.inject({
      method: "POST",
      url: "/api/projects",
      headers: { authorization: `Bearer ${token}` },
      payload: { name: "X" },
    });
    expect(r.statusCode).toBe(403);
  });

  it("editor tidak boleh membuka pengaturan", async () => {
    const token = app.jwt.sign({ sub: "u1", role: "editor" });
    const r = await app.inject({ url: "/api/settings", headers: { authorization: `Bearer ${token}` } });
    expect(r.statusCode).toBe(403);
  });

  it("info sistem memuat matriks SDK", async () => {
    const token = app.jwt.sign({ sub: "u1", role: "admin" });
    const r = await app.inject({ url: "/api/system", headers: { authorization: `Bearer ${token}` } });
    const body = r.json();
    expect(body.expoSdks.find((s: any) => s.id === "58").available).toBe(true);
    expect(body.expoSdks.find((s: any) => s.id === "58").rn).toBe("0.88");
  });
});
