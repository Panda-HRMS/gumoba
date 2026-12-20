/**
 * Workflow engine: runs the steps a button or a field was given in the builder.
 *
 * This file is shared word for word by the panel (to test a workflow) and the phone app
 * (to run it). It imports nothing, so keep it that way. `npm run sync:engine` copies it to
 * apps/runtime-app/src/workflow/engine.ts, and a test fails if the two drift apart.
 */

export type Row = Record<string, any>;
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** "HTTP 2xx" plus, optionally, a field in the body that must equal a value, for APIs that answer 200 with { status: false }. */
export type SuccessRule = { field?: string; equals?: string | number | boolean };

export type ApiEndpoint = {
  id: string;
  label?: string;
  method: HttpMethod;
  /** Added to the base URL, or a full URL. {name} is filled from the step's params. */
  path: string;
  query?: Record<string, string>;
  headers?: Record<string, string>;
  body?: Row;
  success?: SuccessRule;
  /** Where the message is in the answer, for example "message" or "error.message". */
  messagePath?: string;
  errorPath?: string;
  dataPath?: string;
  /** Example values used by Test in the panel. */
  sample?: Record<string, string>;
};

export type ApiLibrary = {
  baseUrl?: string;
  headers?: Record<string, string>;
  timeoutSeconds?: number;
  success?: SuccessRule;
  messagePath?: string;
  errorPath?: string;
  dataPath?: string;
  endpoints: ApiEndpoint[];
};

export type Rule = {
  field: string;
  label?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  equalsField?: string;
  notEqualsField?: string;
  message?: string;
};

export type CondOp = "success" | "failed" | "equals" | "notEquals" | "contains" | "empty" | "notEmpty" | "greater" | "less";
export type Condition = { value: string; op: CondOp; compare?: string };
export type MessageStyle = "success" | "error" | "info" | "toast";

export type Step =
  | { id: string; kind: "validate"; rules: Rule[] }
  | { id: string; kind: "callApi"; endpoint: string; params?: Record<string, string>; query?: Record<string, string>; body?: Row; saveAs?: string; onFail?: "stop" | "continue" }
  | { id: string; kind: "if"; condition: Condition; then: Step[]; else: Step[] }
  | { id: string; kind: "setValue"; target: "form" | "var" | "app"; name: string; value: string; math?: boolean }
  | { id: string; kind: "record"; op: "create" | "update" | "delete"; source: string; recordId?: string; values?: Row; saveAs?: string; onFail?: "stop" | "continue" }
  | { id: string; kind: "message"; style: MessageStyle; title?: string; text: string }
  | { id: string; kind: "confirm"; title: string; text?: string; okLabel?: string }
  | { id: string; kind: "navigate"; screen: string; params?: Record<string, string> }
  | { id: string; kind: "goBack" }
  | { id: string; kind: "clearForm" }
  | { id: string; kind: "refresh"; source?: string }
  | { id: string; kind: "wait"; seconds: number }
  | { id: string; kind: "forEach"; list: string; as: string; steps: Step[] }
  | { id: string; kind: "stop"; text?: string }
  | { id: string; kind: "action"; run: Row };

export type StepKind = Step["kind"];

export type Workflow = {
  /** How the phone shows that something is happening. */
  loading?: "button" | "modal" | "none";
  loadingText?: string;
  steps: Step[];
};

export type ApiResult = {
  ok: boolean;
  status: number | null;
  data: unknown;
  body: unknown;
  message?: string;
  error?: string;
  ms: number;
};

export type Scope = {
  form: Row;
  item?: Row;
  params: Row;
  user?: Row | null;
  app: Row;
  /** Results saved with "save as", and loop items. Shared by every workflow on a screen. */
  vars: Row;
};

export type HttpCall = { method: HttpMethod; url: string; headers: Record<string, string>; body?: unknown; timeoutMs: number };
export type HttpAnswer = { status: number | null; body: unknown; error?: string };

export type LogEntry = {
  stepId: string;
  kind: StepKind;
  ok: boolean;
  text: string;
  request?: HttpCall;
  result?: ApiResult;
};

export interface Host {
  http(call: HttpCall): Promise<HttpAnswer>;
  message(style: MessageStyle, title: string | undefined, text: string): Promise<void>;
  confirm(title: string, text: string | undefined, okLabel: string | undefined): Promise<boolean>;
  setForm(name: string, value: unknown): void;
  setApp(name: string, value: unknown): Promise<void>;
  clearForm(): void;
  navigate(screen: string, params: Row): void;
  goBack(): void;
  refresh(source?: string): void;
  runAction(action: Row, scope: Scope): Promise<void>;
  /** Saves, changes or deletes a record in one of the app's data sources. Throws when it fails. */
  record(op: "create" | "update" | "delete", source: string, id: string | undefined, values: Row): Promise<void>;
  log?(e: LogEntry): void;
}

export type RunMode = "press" | "check";
export type Outcome = {
  status: "done" | "stopped" | "failed";
  /** The last message, for a field check shown under the field. */
  message?: string;
  style?: MessageStyle;
  fieldErrors?: Record<string, string>;
};

// ---------- templates ----------

const TOKEN = /\{\{\s*([^{}]+?)\s*\}\}/g;
const WHOLE = /^\{\{\s*([^{}]+?)\s*\}\}$/;

export function pickPath(value: unknown, path?: string): any {
  if (!path) return value;
  return path.split(".").reduce<any>((v, k) => (v == null ? undefined : v[k]), value);
}

function lookupPath(expr: string, scope: Scope): unknown {
  const [path, fallback] = expr.split("??").map((s) => s.trim());
  const [head, ...rest] = path.split(".");
  let root: unknown;
  if (head === "form") root = scope.form;
  else if (head === "item") root = scope.item;
  else if (head === "params") root = scope.params;
  else if (head === "user") root = scope.user ?? undefined;
  else if (head === "app") root = scope.app;
  else if (head === "now") root = new Date().toISOString();
  else if (head === "today") root = new Date().toISOString().slice(0, 10);
  else root = scope.vars[head];
  const v = rest.length ? pickPath(root, rest.join(".")) : root;
  if ((v === undefined || v === null || v === "") && fallback !== undefined) return fallback.replace(/^["']|["']$/g, "");
  return v;
}

/** "{{form.code}}" gives the value itself; "Hi {{user.name}}" gives text. Old "$form.x" values still work. */
export function resolve(value: unknown, scope: Scope): any {
  if (typeof value !== "string") {
    if (Array.isArray(value)) return value.map((v) => resolve(v, scope));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v, scope)]));
    return value;
  }
  if (/^\$(form|item|params)\./.test(value)) return lookupPath(value.slice(1), scope);
  const whole = value.match(WHOLE);
  if (whole) return lookupPath(whole[1], scope);
  return value.replace(TOKEN, (_, expr: string) => {
    const v = lookupPath(expr, scope);
    if (v == null) return "";
    return typeof v === "object" ? JSON.stringify(v) : String(v);
  });
}

/** The names a template reads, for example ["form.code", "lama.data.id"]. */
export function templateRefs(text: string): string[] {
  return [...text.matchAll(TOKEN)].map((m) => m[1].split("??")[0].trim());
}

// ---------- API ----------

/** Finds a human message in common error body shapes. */
export function messageOf(body: unknown): string | undefined {
  if (!body) return undefined;
  if (typeof body === "string") return body.trim().slice(0, 200) || undefined;
  if (typeof body !== "object") return undefined;
  const b = body as Row;
  const first = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  if (b.errors && typeof b.errors === "object" && !Array.isArray(b.errors)) {
    const [field, v] = Object.entries(b.errors)[0] ?? [];
    const text = first(Array.isArray(v) ? v[0] : v);
    if (field && text) return `${field}: ${text}`.slice(0, 200);
  }
  return (
    first(b.message) ??
    first(b.error?.message) ??
    first(b.error_description) ??
    first(b.error) ??
    first(b.detail) ??
    first(b.title) ??
    (Array.isArray(b.errors) ? (first(b.errors[0]?.message) ?? first(b.errors[0])) : undefined)
  )?.slice(0, 200);
}

function statusText(status: number | null, networkError?: string): string {
  if (status === null) return networkError ?? "Can't reach the server. Check the internet connection.";
  if (status === 401) return "Sign-in needed or the API key is wrong (401)";
  if (status === 403) return "Not allowed (403)";
  if (status === 404) return "Not found (404)";
  if (status === 409) return "Conflict (409)";
  if (status === 400 || status === 422) return `The server rejected the data (${status})`;
  if (status === 429) return "Too many requests (429). Try again in a moment.";
  if (status >= 500) return `The server had a problem (${status}). Try again later.`;
  return `Request failed (${status})`;
}

export function joinUrl(base: string | undefined, path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  const b = (base ?? "").replace(/\/+$/, "");
  if (!path) return b;
  return b + (path.startsWith("/") || path.startsWith("?") ? path : `/${path}`);
}

function withQuery(url: string, query: Record<string, unknown>) {
  const pairs = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== "");
  if (!pairs.length) return url;
  const qs = pairs.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("&");
  return url + (url.includes("?") ? "&" : "?") + qs;
}

/** Turns an endpoint plus a step's values into the HTTP call that is sent. */
export function buildCall(lib: ApiLibrary, ep: ApiEndpoint, step: { params?: Record<string, string>; query?: Record<string, string>; body?: Row }, scope: Scope): HttpCall {
  const params = resolve(step.params ?? {}, scope) as Row;
  const path = ep.path.replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_, name: string) => {
    const v = params[name];
    return v == null ? "" : encodeURIComponent(String(v));
  });
  const query = { ...(resolve(ep.query ?? {}, scope) as Row), ...(resolve(step.query ?? {}, scope) as Row) };
  const headers = Object.fromEntries(
    Object.entries({ ...(lib.headers ?? {}), ...(ep.headers ?? {}) })
      .map(([k, v]) => [k, String(resolve(v, scope) ?? "")])
      .filter(([, v]) => v.trim() !== "" && !/^Bearer\s*$/i.test(v.trim())),
  );
  const hasBody = ep.method !== "GET" && ep.method !== "DELETE";
  const body = hasBody ? { ...(resolve(ep.body ?? {}, scope) as Row), ...(resolve(step.body ?? {}, scope) as Row) } : undefined;
  return {
    method: ep.method,
    url: withQuery(joinUrl(lib.baseUrl, path), query),
    headers,
    body: body && Object.keys(body).length ? body : hasBody ? {} : undefined,
    timeoutMs: (lib.timeoutSeconds ?? 20) * 1000,
  };
}

/** Reads an answer the way the endpoint says: success rule, message, error and data. */
export function readAnswer(lib: ApiLibrary, ep: ApiEndpoint, answer: HttpAnswer, ms: number): ApiResult {
  const { status, body } = answer;
  const rule = ep.success ?? lib.success;
  let ok = status !== null && status >= 200 && status < 300;
  if (ok && rule?.field) {
    const got = pickPath(body, rule.field);
    const want = rule.equals === undefined ? true : rule.equals;
    ok = String(got) === String(want);
  }
  const msgPath = ep.messagePath ?? lib.messagePath;
  const errPath = ep.errorPath ?? lib.errorPath;
  const dataPath = ep.dataPath ?? lib.dataPath;
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : undefined);
  const message = str(msgPath ? pickPath(body, msgPath) : undefined) ?? (ok ? str(pickPath(body, "message")) : undefined);
  const error = ok ? undefined : (str(errPath ? pickPath(body, errPath) : undefined) ?? messageOf(body) ?? statusText(status, answer.error));
  const data = dataPath ? pickPath(body, dataPath) : body && typeof body === "object" && "data" in (body as Row) ? (body as Row).data : body;
  return { ok, status, data, body, message, error, ms };
}

// ---------- validation ----------

export function checkRules(rules: Rule[], form: Row): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const r of rules) {
    if (errors[r.field]) continue;
    const name = r.label ?? r.field;
    const v = form[r.field];
    const text = v == null ? "" : String(v);
    const fail = (why: string) => (errors[r.field] = r.message || why);
    if (!text.trim()) {
      if (r.required) fail(`${name} is required`);
      continue;
    }
    if (r.minLength !== undefined && text.length < r.minLength) fail(`${name} needs at least ${r.minLength} characters`);
    else if (r.maxLength !== undefined && text.length > r.maxLength) fail(`${name} can have at most ${r.maxLength} characters`);
    else if (r.min !== undefined && !(Number(v) >= r.min)) fail(`${name} must be at least ${r.min}`);
    else if (r.max !== undefined && !(Number(v) <= r.max)) fail(`${name} must be at most ${r.max}`);
    else if (r.pattern && !safeRegex(r.pattern)?.test(text)) fail(`${name} is not in the right format`);
    else if (r.equalsField && text !== String(form[r.equalsField] ?? "")) fail(`${name} must match ${r.equalsField}`);
    else if (r.notEqualsField && text === String(form[r.notEqualsField] ?? "")) fail(`${name} must be different from ${r.notEqualsField}`);
  }
  return errors;
}

function safeRegex(p: string): RegExp | null {
  try {
    return new RegExp(p);
  } catch {
    return null;
  }
}

// ---------- arithmetic ----------

/**
 * Works out "2 * (3 + 4) / 7" and similar: numbers, + - * / %, brackets. Nothing else is run,
 * so a value from a form can't execute code. Returns null when the text isn't a sum.
 */
export function calculate(text: string): number | null {
  const src = text.replace(/,/g, ".").replace(/\s+/g, "");
  let i = 0;
  const num = (): number | null => {
    if (src[i] === "(") {
      i++;
      const v = add();
      if (src[i] !== ")") return null;
      i++;
      return v;
    }
    if (src[i] === "-") {
      i++;
      const v = num();
      return v === null ? null : -v;
    }
    const m = src.slice(i).match(/^\d+(\.\d+)?/);
    if (!m) return null;
    i += m[0].length;
    return Number(m[0]);
  };
  const mul = (): number | null => {
    let v = num();
    while (v !== null && (src[i] === "*" || src[i] === "/" || src[i] === "%")) {
      const op = src[i++];
      const r = num();
      if (r === null) return null;
      v = op === "*" ? v * r : op === "/" ? (r === 0 ? NaN : v / r) : v % r;
    }
    return v;
  };
  const add = (): number | null => {
    let v = mul();
    while (v !== null && (src[i] === "+" || src[i] === "-")) {
      const op = src[i++];
      const r = mul();
      if (r === null) return null;
      v = op === "+" ? v + r : v - r;
    }
    return v;
  };
  if (!src || src.length > 500) return null;
  const v = add();
  if (v === null || i !== src.length || !Number.isFinite(v)) return null;
  return Math.round(v * 1e10) / 1e10;
}

// ---------- conditions ----------

const isEmpty = (v: unknown) => v == null || v === "" || (Array.isArray(v) && !v.length) || (typeof v === "object" && !Array.isArray(v) && !Object.keys(v as object).length);

export function testCondition(c: Condition, scope: Scope): boolean {
  const v = resolve(c.value, scope);
  const other = c.compare === undefined ? undefined : resolve(c.compare, scope);
  switch (c.op) {
    case "success":
      return Boolean(v && typeof v === "object" && (v as ApiResult).ok);
    case "failed":
      return !(v && typeof v === "object" && (v as ApiResult).ok);
    case "equals":
      return String(v ?? "") === String(other ?? "");
    case "notEquals":
      return String(v ?? "") !== String(other ?? "");
    case "contains":
      return Array.isArray(v) ? v.map(String).includes(String(other)) : String(v ?? "").toLowerCase().includes(String(other ?? "").toLowerCase());
    case "empty":
      return isEmpty(v);
    case "notEmpty":
      return !isEmpty(v);
    case "greater":
      return Number(v) > Number(other);
    case "less":
      return Number(v) < Number(other);
  }
}

// ---------- labels (panel and logs) ----------

export const STEP_LABEL: Record<StepKind, string> = {
  validate: "Validate input",
  callApi: "Call API",
  if: "If / Else",
  setValue: "Set value",
  record: "Save data",
  message: "Show message",
  confirm: "Ask to confirm",
  navigate: "Go to screen",
  goBack: "Go back",
  clearForm: "Clear form",
  refresh: "Refresh lists",
  wait: "Wait",
  forEach: "For each item",
  stop: "Stop",
  action: "Other action",
};

// ---------- runner ----------

class Halt {
  constructor(readonly outcome: Outcome) {}
}

const MAX_STEPS = 500;

export async function runWorkflow(wf: Workflow, lib: ApiLibrary | undefined, scope: Scope, host: Host, mode: RunMode = "press"): Promise<Outcome> {
  let count = 0;
  let last: { message?: string; style?: MessageStyle } = {};

  const log = (step: Step, ok: boolean, text: string, extra?: Partial<LogEntry>) => host.log?.({ stepId: step.id, kind: step.kind, ok, text, ...extra });

  const say = async (style: MessageStyle, title: string | undefined, text: string) => {
    last = { message: text, style };
    // A field check shows its message under the field instead of a pop-up.
    if (mode === "check" && style !== "toast") return;
    await host.message(style, title, text);
  };

  const runList = async (steps: Step[]): Promise<void> => {
    for (const step of steps) {
      if (++count > MAX_STEPS) throw new Halt({ status: "failed", message: "The workflow ran too many steps", style: "error" });
      await runOne(step);
    }
  };

  const runOne = async (step: Step): Promise<void> => {
    switch (step.kind) {
      case "validate": {
        const errors = checkRules(step.rules, scope.form);
        const first = Object.values(errors)[0];
        if (first) {
          log(step, false, first);
          if (mode === "press") await host.message("toast", undefined, first);
          throw new Halt({ status: "failed", message: first, style: "error", fieldErrors: errors });
        }
        log(step, true, "Input is valid");
        return;
      }
      case "callApi": {
        const ep = lib?.endpoints.find((e) => e.id === step.endpoint);
        if (!ep) {
          const text = `Endpoint "${step.endpoint}" does not exist`;
          log(step, false, text);
          await say("error", "Failed", text);
          throw new Halt({ status: "failed", message: text, style: "error" });
        }
        const call = buildCall(lib!, ep, step, scope);
        const t0 = Date.now();
        let answer: HttpAnswer;
        try {
          answer = await host.http(call);
        } catch (e) {
          answer = { status: null, body: null, error: (e as Error).message };
        }
        const result = readAnswer(lib!, ep, answer, Date.now() - t0);
        if (step.saveAs) scope.vars[step.saveAs] = result;
        scope.vars.last = result;
        log(step, result.ok, `${call.method} ${call.url.replace(/^https?:\/\/[^/]+/, "")} → ${result.status ?? "no answer"}${result.ok ? "" : `: ${result.error}`}`, { request: call, result });
        if (!result.ok && (step.onFail ?? "stop") === "stop") {
          await say("error", "Failed", result.error ?? "Something went wrong");
          throw new Halt({ status: "failed", message: result.error, style: "error" });
        }
        if (result.ok && result.message) last = { message: result.message, style: "success" };
        return;
      }
      case "if": {
        const yes = testCondition(step.condition, scope);
        log(step, true, yes ? "Yes" : "No");
        return runList(yes ? step.then : step.else);
      }
      case "setValue": {
        let v = resolve(step.value, scope);
        if (step.math) {
          const n = calculate(String(v ?? ""));
          if (n === null) {
            const text = `Can't work out "${String(v ?? "")}" as a number`;
            log(step, false, text);
            await say("error", "Failed", text);
            throw new Halt({ status: "failed", message: text, style: "error" });
          }
          v = n;
        }
        if (step.target === "form") {
          host.setForm(step.name, v);
          scope.form = { ...scope.form, [step.name]: v };
        } else if (step.target === "app") {
          await host.setApp(step.name, v);
          scope.app = { ...scope.app, [step.name]: v };
        } else scope.vars[step.name] = v;
        log(step, true, `${step.target}.${step.name} = ${typeof v === "object" ? JSON.stringify(v) : String(v ?? "")}`.slice(0, 160));
        return;
      }
      case "record": {
        const id = step.recordId ? String(resolve(step.recordId, scope) ?? "") : undefined;
        const values = resolve(step.values ?? {}, scope) as Row;
        const what = `${step.op === "create" ? "Add to" : step.op === "update" ? "Change in" : "Delete from"} ${step.source}`;
        let result: ApiResult;
        const t0 = Date.now();
        try {
          if (step.op !== "create" && !id) throw new Error("No record id");
          await host.record(step.op, step.source, id, values);
          result = { ok: true, status: null, data: { ...values, ...(id ? { id } : {}) }, body: null, ms: Date.now() - t0 };
        } catch (e) {
          result = { ok: false, status: null, data: null, body: null, error: (e as Error).message || "Couldn't save", ms: Date.now() - t0 };
        }
        if (step.saveAs) scope.vars[step.saveAs] = result;
        scope.vars.last = result;
        log(step, result.ok, result.ok ? what : `${what}: ${result.error}`, { result });
        if (!result.ok && (step.onFail ?? "stop") === "stop") {
          await say("error", "Failed", result.error ?? "Couldn't save");
          throw new Halt({ status: "failed", message: result.error, style: "error" });
        }
        return;
      }
      case "message": {
        const text = String(resolve(step.text, scope) ?? "");
        const title = step.title ? String(resolve(step.title, scope)) : undefined;
        log(step, step.style !== "error", text);
        await say(step.style, title, text);
        return;
      }
      case "confirm": {
        const yes = mode === "check" ? true : await host.confirm(String(resolve(step.title, scope)), step.text ? String(resolve(step.text, scope)) : undefined, step.okLabel);
        log(step, yes, yes ? "Confirmed" : "Cancelled");
        if (!yes) throw new Halt({ status: "stopped" });
        return;
      }
      case "navigate":
        log(step, true, `Open ${step.screen}`);
        host.navigate(step.screen, resolve(step.params ?? {}, scope));
        return;
      case "goBack":
        log(step, true, "Go back");
        host.goBack();
        return;
      case "clearForm":
        log(step, true, "Form cleared");
        host.clearForm();
        scope.form = {};
        return;
      case "refresh":
        log(step, true, step.source ? `Refresh ${step.source}` : "Refresh lists");
        host.refresh(step.source);
        return;
      case "wait": {
        const s = Math.min(Math.max(Number(step.seconds) || 0, 0), 30);
        log(step, true, `Wait ${s} s`);
        await new Promise((r) => setTimeout(r, s * 1000));
        return;
      }
      case "forEach": {
        const list = resolve(step.list, scope);
        const items = Array.isArray(list) ? list : [];
        log(step, true, `${items.length} item(s)`);
        for (let i = 0; i < items.length; i++) {
          scope.vars[step.as] = items[i];
          scope.vars.index = i;
          await runList(step.steps);
        }
        return;
      }
      case "stop": {
        const text = step.text ? String(resolve(step.text, scope)) : undefined;
        log(step, !text, text ?? "Stopped");
        if (text) await say("error", "Failed", text);
        throw new Halt(text ? { status: "failed", message: text, style: "error" } : { status: "stopped", ...last });
      }
      case "action":
        log(step, true, String(step.run.action ?? "action"));
        await host.runAction(resolve(step.run, scope), scope);
        return;
    }
  };

  try {
    await runList(wf.steps);
    return { status: "done", ...last };
  } catch (e) {
    if (e instanceof Halt) return e.outcome;
    const text = (e as Error).message ?? String(e);
    return { status: "failed", message: text, style: "error" };
  }
}

// ---------- helpers for the panel ----------

export function newId(kind: string): string {
  return `${kind}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Every step in a workflow, branches and loops included, in order. */
export function flatten(steps: Step[]): Step[] {
  return steps.flatMap((s) => [s, ...(s.kind === "if" ? [...flatten(s.then), ...flatten(s.else)] : s.kind === "forEach" ? flatten(s.steps) : [])]);
}

/** Names saved by earlier steps, for the value picker. */
export function savedNames(steps: Step[]): string[] {
  const out = new Set<string>();
  for (const s of flatten(steps)) {
    if ((s.kind === "callApi" || s.kind === "record") && s.saveAs) out.add(s.saveAs);
    if (s.kind === "setValue" && s.target === "var") out.add(s.name);
    if (s.kind === "forEach") out.add(s.as);
  }
  return [...out];
}
