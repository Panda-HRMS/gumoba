import { AppSchema } from "./app";
import { entryOf } from "./catalog";
import type { Node } from "./nodes";
import { flatten, type Workflow } from "./workflow/engine";

export type Issue = { path: string; message: string };
/**
 * ok: false means the design is broken and can't be saved. With { draft: true }, unfinished parts
 * (a workflow without its endpoint, Google sign-in not turned on yet) come back as warnings and the
 * draft can still be saved; publishing and building use the strict check, where they block.
 */
export type ValidationResult = { ok: true; schema: AppSchema; warnings: Issue[] } | { ok: false; issues: Issue[] };

export const LIMITS = { nodes: 2000, depth: 24 } as const;

export function walk(node: Node, visit: (n: Node, depth: number) => void, depth = 1): void {
  visit(node, depth);
  node.children?.forEach((c) => walk(c, visit, depth + 1));
  if (node.item) walk(node.item, visit, depth + 1);
}

export function validateSchema(input: unknown, opts: { draft?: boolean } = {}): ValidationResult {
  const parsed = AppSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    };
  }

  const schema = parsed.data;
  const issues: Issue[] = [];
  const warnings: Issue[] = [];
  /** Broken: always blocks saving. */
  const add = (path: string, message: string) => issues.push({ path, message });
  /** Unfinished: blocks publishing and building, not saving a draft. */
  const warn = (path: string, message: string) => warnings.push({ path, message });

  const screenIds = new Set<string>();
  schema.screens.forEach((s, i) => {
    if (screenIds.has(s.id)) add(`screens.${i}.id`, `Duplicate screen id: ${s.id}`);
    screenIds.add(s.id);
  });

  const sources = new Map<string, (typeof schema.dataSources)[number]>();
  schema.dataSources.forEach((d, i) => {
    if (sources.has(d.id)) add(`dataSources.${i}.id`, `Duplicate data source id: ${d.id}`);
    sources.set(d.id, d);
    if (d.provider === "sqlite" && !d.fields?.length) warn(`dataSources.${i}.fields`, "SQLite table needs at least one field");
    if (d.provider === "rest" && !d.url) warn(`dataSources.${i}.url`, "REST source needs a URL");
    if (d.api && d.provider !== "rest") add(`dataSources.${i}.api`, "API settings only apply to REST sources");
    for (const k of ["list", "create", "update", "remove"] as const) {
      const p = d.api?.[k]?.path;
      if (p && /^[a-z]+:/i.test(p) && !p.startsWith("https://")) add(`dataSources.${i}.api.${k}.path`, "Must start with https://");
    }
  });

  if (!screenIds.has(schema.app.initialScreen)) add("app.initialScreen", "The first screen does not exist");
  schema.app.navigation?.tabs?.forEach((t, i) => {
    if (!screenIds.has(t)) add(`app.navigation.tabs.${i}`, `Screen does not exist: ${t}`);
  });
  const google = schema.app.auth?.google?.enabled;
  if (schema.app.backup?.googleDrive && !google) warn("app.backup.googleDrive", "Drive backup needs Google sign-in turned on");
  if (schema.app.auth?.required && !google) warn("app.auth.required", "A sign-in screen needs Google sign-in turned on");
  const cb = schema.app.navigation?.centerButton;
  if (cb && schema.app.navigation?.type !== "tabs") add("app.navigation.centerButton", "The center button only shows with bottom tabs");
  if (cb?.onPress.action === "navigate" && !screenIds.has(cb.onPress.screen)) add("app.navigation.centerButton", `Opens a screen that does not exist: ${cb.onPress.screen}`);
  if (schema.app.navigation?.type === "tabs" && !schema.app.navigation.tabs?.length) {
    add("app.navigation.tabs", "Tab navigation needs at least one screen");
  }

  const endpoints = new Set<string>();
  schema.api?.endpoints.forEach((e, i) => {
    if (endpoints.has(e.id)) add(`api.endpoints.${i}.id`, `Duplicate endpoint name: ${e.id}`);
    endpoints.add(e.id);
    if (!/^https?:\/\//.test(e.path) && !schema.api?.baseUrl) warn(`api.endpoints.${i}.path`, `${e.id} needs a base URL or a full https:// address`);
  });
  const checkFlow = (wf: Workflow | undefined, where: string) => {
    if (!wf) return;
    for (const st of flatten(wf.steps)) {
      if (st.kind === "callApi" && !endpoints.has(st.endpoint)) warn(where, st.endpoint ? `Workflow calls an endpoint that does not exist: ${st.endpoint}` : "A Call API block in a workflow has no endpoint yet");
      if (st.kind === "navigate" && !screenIds.has(st.screen)) warn(where, `Workflow opens a screen that does not exist: ${st.screen}`);
      if (st.kind === "refresh" && st.source && !sources.has(st.source)) warn(where, `Workflow refreshes data that does not exist: ${st.source}`);
      if (st.kind === "record" && !sources.has(st.source)) warn(where, `Workflow saves to data that does not exist: ${st.source}`);
    }
  };

  let total = 0;
  schema.screens.forEach((screen, si) => {
    walk(screen.root, (node, depth) => {
      const where = `screens.${si}.${node.id ?? node.type}`;
      total += 1;
      if (depth > LIMITS.depth) add(where, `Nested deeper than ${LIMITS.depth} levels`);
      const entry = entryOf(node.type);
      if (entry.needsSource) {
        if (!node.source) warn(where, `${node.type} needs a data source`);
        else if (!sources.has(node.source)) warn(where, `Data source does not exist: ${node.source}`);
      }
      if (node.type === "list" && !node.item) add(where, "List needs an item template");
      if (node.children?.length && !entry.container) add(where, `${node.type} cannot contain other components`);

      if (node.type === "webview" && typeof node.props?.url === "string" && node.props.url.startsWith("http://")) warn(where, "Android blocks http:// pages inside apps. Use an https:// address.");
      checkFlow(node.workflow, where);
      checkFlow(node.onCheck, where);
      const a = node.onPress;
      if (a?.action === "navigate" && !screenIds.has(a.screen)) warn(where, `Opens a screen that does not exist: ${a.screen}`);
      if (a && "source" in a && !sources.has(a.source)) warn(where, `Data source does not exist: ${a.source}`);
      if ((a?.action === "signIn" || node.type === "profileCard") && !google) warn(where, "Turn on Google sign-in in Screens and app first");
      if ((a?.action === "backupNow" || a?.action === "restoreBackup" || node.type === "backupCard") && !schema.app.backup?.googleDrive) {
        warn(where, "Turn on Google Drive backup in Screens and app first");
      }
      if (a?.action === "request" && sources.get(a.source)?.provider !== "rest" && sources.has(a.source)) {
        add(where, `Request needs a REST data source, ${a.source} is not one`);
      }
    });
  });
  if (total > LIMITS.nodes) add("screens", `More than ${LIMITS.nodes} components`);

  if (issues.length) return { ok: false, issues: [...issues, ...warnings] };
  if (warnings.length && !opts.draft) return { ok: false, issues: warnings };
  return { ok: true, schema, warnings };
}
