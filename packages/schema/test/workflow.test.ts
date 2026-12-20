import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  blankSchema,
  buildCall,
  calculate,
  checkRules,
  readAnswer,
  resolve,
  runWorkflow,
  validateSchema,
  type ApiLibrary,
  type Host,
  type HttpAnswer,
  type HttpCall,
  type Scope,
  type Workflow,
} from "../src";

const lib: ApiLibrary = {
  baseUrl: "https://api.toko.test",
  headers: { Authorization: "Bearer {{app.token}}" },
  success: { field: "status", equals: true },
  messagePath: "message",
  endpoints: [
    { id: "cekDataLama", method: "GET", path: "/items/{kode}" },
    { id: "updateData", method: "PUT", path: "/items/{id}", body: { source: "app" } },
  ],
};

const scope = (form: Record<string, unknown> = {}): Scope => ({ form, params: {}, app: { token: "t0k" }, vars: {}, user: { email: "a@b.c" } });

function fakeHost(answers: (c: HttpCall) => HttpAnswer) {
  const calls: HttpCall[] = [];
  const shown: string[] = [];
  const form: Record<string, unknown> = {};
  let cleared = false;
  const host: Host = {
    http: async (c) => (calls.push(c), answers(c)),
    message: async (style, title, text) => void shown.push(`${style}:${title ?? ""}:${text}`),
    confirm: async () => true,
    setForm: (n, v) => void (form[n] = v),
    setApp: async () => undefined,
    clearForm: () => void (cleared = true),
    navigate: () => undefined,
    goBack: () => undefined,
    refresh: () => undefined,
    runAction: async () => undefined,
    record: async (op, source, id) => {
      if (source === "broken") throw new Error("Disk full");
      calls.push({ method: "POST", url: `record:${op}:${source}:${id ?? ""}`, headers: {}, timeoutMs: 0 });
    },
  };
  return { host, calls, shown, form, wasCleared: () => cleared };
}

describe("templates", () => {
  it("keeps the type of a whole value and fills text", () => {
    const s = scope({ qty: 3, code: "A 1" });
    expect(resolve("{{form.qty}}", s)).toBe(3);
    expect(resolve("Code {{form.code}}!", s)).toBe("Code A 1!");
    expect(resolve("$form.code", s)).toBe("A 1");
    expect(resolve("{{form.missing ?? Coba lagi}}", s)).toBe("Coba lagi");
    expect(resolve({ a: "{{user.email}}", b: ["{{form.qty}}"] }, s)).toEqual({ a: "a@b.c", b: [3] });
  });
});

describe("API calls", () => {
  it("builds the URL, headers and body", () => {
    const s = scope({ baru: "B-2" });
    s.vars.lama = { data: { id: 42 } };
    const call = buildCall(lib, lib.endpoints[1], { params: { id: "{{lama.data.id}}" }, body: { kodeBaru: "{{form.baru}}" } }, s);
    expect(call.url).toBe("https://api.toko.test/items/42");
    expect(call.headers.Authorization).toBe("Bearer t0k");
    expect(call.body).toEqual({ source: "app", kodeBaru: "B-2" });
  });

  it("drops an empty Bearer header and sends no body on GET", () => {
    const s = scope();
    s.app = {};
    const call = buildCall(lib, lib.endpoints[0], { params: { kode: "a/b" } }, s);
    expect(call.headers.Authorization).toBeUndefined();
    expect(call.url).toBe("https://api.toko.test/items/a%2Fb");
    expect(call.body).toBeUndefined();
  });

  it("treats 200 with status false as a failure and finds its message", () => {
    const r = readAnswer(lib, lib.endpoints[0], { status: 200, body: { status: false, message: "Barang tidak terdaftar" } }, 5);
    expect(r.ok).toBe(false);
    expect(r.error).toBe("Barang tidak terdaftar");
    const ok = readAnswer(lib, lib.endpoints[0], { status: 200, body: { status: true, message: "Ditemukan", data: { id: 1 } } }, 5);
    expect(ok).toMatchObject({ ok: true, message: "Ditemukan", data: { id: 1 } });
    const down = readAnswer(lib, lib.endpoints[0], { status: 503, body: null }, 5);
    expect(down.error).toMatch(/503/);
  });
});

describe("validation", () => {
  it("checks required, length and not-equal", () => {
    expect(checkRules([{ field: "baru", required: true }], {})).toEqual({ baru: "baru is required" });
    expect(checkRules([{ field: "baru", label: "Data baru", minLength: 3 }], { baru: "ab" }).baru).toMatch(/at least 3/);
    expect(checkRules([{ field: "baru", notEqualsField: "lama" }], { baru: "x", lama: "x" }).baru).toMatch(/different/);
    expect(checkRules([{ field: "baru", required: true, minLength: 3 }], { baru: "abc" })).toEqual({});
  });
});

describe("runWorkflow", () => {
  const save: Workflow = {
    steps: [
      { id: "v", kind: "validate", rules: [{ field: "dataBaru", label: "Data baru", required: true, notEqualsField: "dataLama" }] },
      { id: "c", kind: "callApi", endpoint: "updateData", params: { id: "{{lama.data.id}}" }, body: { kodeBaru: "{{form.dataBaru}}" }, saveAs: "hasil", onFail: "continue" },
      {
        id: "i",
        kind: "if",
        condition: { value: "{{hasil}}", op: "success" },
        then: [
          { id: "m1", kind: "message", style: "success", title: "Berhasil", text: "{{hasil.message}}" },
          { id: "cl", kind: "clearForm" },
        ],
        else: [{ id: "m2", kind: "message", style: "error", title: "Gagal", text: "{{hasil.error ?? Coba lagi nanti}}" }],
      },
    ],
  };

  it("runs the data lama / data baru flow to the success modal", async () => {
    const f = fakeHost(() => ({ status: 200, body: { status: true, message: "Data berhasil diganti" } }));
    const s = scope({ dataLama: "BRG-001", dataBaru: "BRG-777" });
    s.vars.lama = { ok: true, data: { id: 42 } };
    const out = await runWorkflow(save, lib, s, f.host);
    expect(out.status).toBe("done");
    expect(f.calls[0].url).toBe("https://api.toko.test/items/42");
    expect(f.shown).toEqual(["success:Berhasil:Data berhasil diganti"]);
    expect(f.wasCleared()).toBe(true);
  });

  it("takes the else branch with the API's message", async () => {
    const f = fakeHost(() => ({ status: 422, body: { errors: { kodeBaru: ["sudah dipakai"] } } }));
    const s = scope({ dataLama: "A", dataBaru: "B" });
    s.vars.lama = { data: { id: 1 } };
    await runWorkflow(save, lib, s, f.host);
    expect(f.shown).toEqual(["error:Gagal:kodeBaru: sudah dipakai"]);
  });

  it("stops at validation without calling the API", async () => {
    const f = fakeHost(() => ({ status: 200, body: {} }));
    const out = await runWorkflow(save, lib, scope({ dataLama: "A", dataBaru: "A" }), f.host);
    expect(out.status).toBe("failed");
    expect(out.fieldErrors?.dataBaru).toMatch(/different/);
    expect(f.calls).toHaveLength(0);
  });

  it("stops on a failed call by default and shows the error", async () => {
    const f = fakeHost(() => ({ status: null, body: null, error: "offline" }));
    const wf: Workflow = { steps: [{ id: "c", kind: "callApi", endpoint: "cekDataLama", params: { kode: "x" } }, { id: "t", kind: "message", style: "toast", text: "never" }] };
    const out = await runWorkflow(wf, lib, scope(), f.host);
    expect(out.status).toBe("failed");
    expect(f.shown).toEqual(["error:Failed:offline"]);
  });

  it("a field check keeps messages inline and shares its result with the screen", async () => {
    const f = fakeHost(() => ({ status: 200, body: { status: true, message: "Ditemukan", data: { id: 9, nama: "Kursi" } } }));
    const s = scope({ dataLama: "BRG-001" });
    const check: Workflow = { steps: [{ id: "c", kind: "callApi", endpoint: "cekDataLama", params: { kode: "{{form.dataLama}}" }, saveAs: "lama" }] };
    const out = await runWorkflow(check, lib, s, f.host, "check");
    expect(out).toMatchObject({ status: "done", message: "Ditemukan" });
    expect(f.shown).toEqual([]);
    expect(s.vars.lama.data.nama).toBe("Kursi");
  });

  it("loops over a list and sets values", async () => {
    const f = fakeHost(() => ({ status: 200, body: {} }));
    const s = scope();
    s.vars.rows = [{ n: 1 }, { n: 2 }];
    const wf: Workflow = {
      steps: [
        { id: "a", kind: "setValue", target: "var", name: "total", value: "0" },
        { id: "l", kind: "forEach", list: "{{rows}}", as: "row", steps: [{ id: "s", kind: "setValue", target: "form", name: "last", value: "{{row.n}}" }] },
      ],
    };
    await runWorkflow(wf, lib, s, f.host);
    expect(f.form.last).toBe(2);
  });
});

describe("calculations and saving data", () => {
  it("works out sums and refuses anything else", () => {
    expect(calculate("2 * (3 + 4) / 7")).toBe(2);
    expect(calculate("10 - -2")).toBe(12);
    expect(calculate("0,1 + 0,2")).toBe(0.3);
    expect(calculate("1/0")).toBeNull();
    expect(calculate("alert(1)")).toBeNull();
    expect(calculate("2 +")).toBeNull();
  });

  it("calculates a total from form values", async () => {
    const f = fakeHost(() => ({ status: 200, body: {} }));
    const wf: Workflow = { steps: [{ id: "t", kind: "setValue", target: "form", name: "total", value: "{{form.qty}} * {{form.price}}", math: true }] };
    await runWorkflow(wf, lib, scope({ qty: "3", price: "2500" }), f.host);
    expect(f.form.total).toBe(7500);
    const bad = await runWorkflow(wf, lib, scope({ qty: "abc", price: "1" }), f.host);
    expect(bad.status).toBe("failed");
  });

  it("saves a record and stops when saving fails", async () => {
    const f = fakeHost(() => ({ status: 200, body: {} }));
    const ok = await runWorkflow({ steps: [{ id: "r", kind: "record", op: "create", source: "sales", values: { qty: "{{form.qty}}" }, saveAs: "saved" }] }, lib, scope({ qty: 2 }), f.host);
    expect(ok.status).toBe("done");
    expect(f.calls[0].url).toBe("record:create:sales:");
    const bad = await runWorkflow({ steps: [{ id: "r", kind: "record", op: "update", source: "broken", recordId: "1" }] }, lib, scope(), f.host);
    expect(bad).toMatchObject({ status: "failed", message: "Disk full" });
  });
});

describe("schema", () => {
  it("accepts a workflow and catches a missing endpoint", () => {
    const s = blankSchema("Uji");
    s.api = lib;
    s.screens[0].root.children = [{ type: "button", props: { label: "Simpan" }, workflow: { steps: [{ id: "c", kind: "callApi", endpoint: "updateData" }] } }];
    expect(validateSchema(s).ok).toBe(true);
    s.screens[0].root.children[0].workflow = { steps: [{ id: "c", kind: "callApi", endpoint: "hilang" }] };
    const r = validateSchema(s);
    expect(r.ok).toBe(false);
  });

  it("lets an unfinished draft be saved but not published", () => {
    const s = blankSchema("Uji");
    s.screens[0].root.children = [
      { type: "button", props: { label: "Masuk" }, workflow: { steps: [{ id: "c", kind: "callApi", endpoint: "" }] } },
      { type: "profileCard", props: {} },
    ];
    const draft = validateSchema(s, { draft: true });
    expect(draft.ok).toBe(true);
    if (draft.ok) expect(draft.warnings.map((w) => w.message)).toEqual(["A Call API block in a workflow has no endpoint yet", "Turn on Google sign-in in Screens and app first"]);
    expect(validateSchema(s).ok).toBe(false);
    // Broken designs still can't be saved.
    expect(validateSchema({ ...s, screens: [...s.screens, s.screens[0]] }, { draft: true }).ok).toBe(false);
  });

  it("the phone app has the same engine", () => {
    const a = readFileSync(join(__dirname, "../src/workflow/engine.ts"), "utf8");
    const b = readFileSync(join(__dirname, "../../../apps/runtime-app/src/workflow/engine.ts"), "utf8");
    expect(b, "Run npm run sync:engine").toBe(a);
  });
});
