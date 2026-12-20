import { newId, type ApiLibrary, type AppSchema, type Step, type StepKind } from "@builder/schema";

/** A place in the flow: the top list, or a branch or loop body of a step. */
export type Slot = { parent: string | null; branch: "steps" | "then" | "else"; index: number };

export function listAt(steps: Step[], parent: string | null, branch: Slot["branch"]): Step[] | undefined {
  if (parent === null) return steps;
  const p = find(steps, parent);
  if (!p) return undefined;
  if (p.kind === "if" && (branch === "then" || branch === "else")) return p[branch];
  if (p.kind === "forEach" && branch === "steps") return p.steps;
  return undefined;
}

export function find(steps: Step[], id: string): Step | undefined {
  for (const s of steps) {
    if (s.id === id) return s;
    const inner = s.kind === "if" ? find(s.then, id) ?? find(s.else, id) : s.kind === "forEach" ? find(s.steps, id) : undefined;
    if (inner) return inner;
  }
  return undefined;
}

/** Where a step sits, so it can be moved or a new one put after it. */
export function slotOf(steps: Step[], id: string, parent: string | null = null, branch: Slot["branch"] = "steps"): Slot | undefined {
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (s.id === id) return { parent, branch, index: i };
    const inner =
      s.kind === "if" ? slotOf(s.then, id, s.id, "then") ?? slotOf(s.else, id, s.id, "else") : s.kind === "forEach" ? slotOf(s.steps, id, s.id, "steps") : undefined;
    if (inner) return inner;
  }
  return undefined;
}

function mapList(steps: Step[], parent: string | null, branch: Slot["branch"], fn: (list: Step[]) => Step[]): Step[] {
  if (parent === null) return fn(steps);
  return steps.map((s) => {
    if (s.id === parent) {
      if (s.kind === "if" && (branch === "then" || branch === "else")) return { ...s, [branch]: fn(s[branch]) };
      if (s.kind === "forEach") return { ...s, steps: fn(s.steps) };
      return s;
    }
    if (s.kind === "if") return { ...s, then: mapList(s.then, parent, branch, fn), else: mapList(s.else, parent, branch, fn) };
    if (s.kind === "forEach") return { ...s, steps: mapList(s.steps, parent, branch, fn) };
    return s;
  });
}

export function insert(steps: Step[], slot: Slot, step: Step): Step[] {
  return mapList(steps, slot.parent, slot.branch, (list) => [...list.slice(0, slot.index), step, ...list.slice(slot.index)]);
}

export function remove(steps: Step[], id: string): Step[] {
  return steps
    .filter((s) => s.id !== id)
    .map((s) => (s.kind === "if" ? { ...s, then: remove(s.then, id), else: remove(s.else, id) } : s.kind === "forEach" ? { ...s, steps: remove(s.steps, id) } : s));
}

export function update(steps: Step[], id: string, fn: (s: Step) => Step): Step[] {
  return steps.map((s) => {
    if (s.id === id) return fn(s);
    if (s.kind === "if") return { ...s, then: update(s.then, id, fn), else: update(s.else, id, fn) };
    if (s.kind === "forEach") return { ...s, steps: update(s.steps, id, fn) };
    return s;
  });
}

const contains = (s: Step, id: string): boolean => s.id === id || Boolean(find(s.kind === "if" ? [...s.then, ...s.else] : s.kind === "forEach" ? s.steps : [], id));

/** Moves a step to a slot. A step can't go inside itself. */
export function move(steps: Step[], id: string, to: Slot): Step[] {
  const step = find(steps, id);
  const from = slotOf(steps, id);
  if (!step || !from) return steps;
  if (to.parent && contains(step, to.parent)) return steps;
  const sameList = from.parent === to.parent && from.branch === to.branch;
  const index = sameList && from.index < to.index ? to.index - 1 : to.index;
  if (sameList && index === from.index) return steps;
  return insert(remove(steps, id), { ...to, index }, step);
}

/** Gives every step in a copied block new ids. */
export function reId(s: Step): Step {
  const id = newId(s.kind);
  if (s.kind === "if") return { ...s, id, then: s.then.map(reId), else: s.else.map(reId) };
  if (s.kind === "forEach") return { ...s, id, steps: s.steps.map(reId) };
  return { ...s, id };
}

/** A new block with sensible defaults. */
export function make(kind: StepKind, ctx: { schema: AppSchema; fields: string[]; saved: string[] }): Step {
  const id = newId(kind);
  const ep = ctx.schema.api?.endpoints[0];
  switch (kind) {
    case "validate":
      return { id, kind, rules: ctx.fields.slice(0, 1).map((field) => ({ field, required: true })) };
    case "callApi":
      return { id, kind, endpoint: ep?.id ?? "", saveAs: "hasil", onFail: "continue" };
    case "if":
      return { id, kind, condition: { value: `{{${ctx.saved.at(-1) ?? "hasil"}}}`, op: "success" }, then: [], else: [] };
    case "setValue":
      return { id, kind, target: "form", name: ctx.fields[0] ?? "value", value: "" };
    case "record":
      return { id, kind, op: "create", source: ctx.schema.dataSources[0]?.id ?? "", values: Object.fromEntries(ctx.fields.map((f) => [f, `{{form.${f}}}`])), onFail: "stop" };
    case "message":
      return { id, kind, style: "success", title: "Success", text: `{{${ctx.saved.at(-1) ?? "hasil"}.message ?? Done}}` };
    case "confirm":
      return { id, kind, title: "Are you sure?", text: "", okLabel: "Yes" };
    case "navigate":
      return { id, kind, screen: ctx.schema.screens[0].id };
    case "goBack":
    case "clearForm":
      return { id, kind };
    case "refresh":
      return { id, kind };
    case "wait":
      return { id, kind, seconds: 1 };
    case "forEach":
      return { id, kind, list: `{{${ctx.saved.at(-1) ?? "hasil"}.data}}`, as: "row", steps: [] };
    case "stop":
      return { id, kind, text: "" };
    case "action":
      return { id, kind, run: { action: "openUrl", url: "https://" } };
  }
}

/** The flow from the mock-up: check the input, call the API, then a success or failure pop-up. */
export function example(lib: ApiLibrary | undefined, fields: string[], mode: "press" | "check"): Step[] {
  const ep = lib?.endpoints.find((e) => (mode === "check" ? e.method === "GET" : e.method !== "GET")) ?? lib?.endpoints[0];
  const endpoint = ep?.id ?? "";
  if (mode === "check") {
    return [{ id: newId("callApi"), kind: "callApi", endpoint, saveAs: "check", onFail: "stop", params: {} }];
  }
  return [
    { id: newId("validate"), kind: "validate", rules: fields.map((field) => ({ field, required: true })) },
    {
      id: newId("callApi"),
      kind: "callApi",
      endpoint,
      saveAs: "hasil",
      onFail: "continue",
      ...(ep && ep.method !== "GET" && ep.method !== "DELETE" ? { body: Object.fromEntries(fields.map((f) => [f, `{{form.${f}}}`])) } : {}),
    },
    {
      id: newId("if"),
      kind: "if",
      condition: { value: "{{hasil}}", op: "success" },
      then: [
        { id: newId("message"), kind: "message", style: "success", title: "Success", text: "{{hasil.message ?? Saved}}" },
        { id: newId("clearForm"), kind: "clearForm" },
      ],
      else: [{ id: newId("message"), kind: "message", style: "error", title: "Failed", text: "{{hasil.error ?? Try again later}}" }],
    },
  ];
}

// ---------- templates ----------

export type Template = { id: string; title: string; text: string; blocks: string[]; build(): Step[] };

type TplCtx = { lib?: ApiLibrary; fields: string[]; sources: string[]; firstScreen: string; field?: string };

const pickEp = (lib: ApiLibrary | undefined, methods: string[], hint?: RegExp) =>
  // Only an endpoint with a fitting method; otherwise the block asks the user to choose one.
  lib?.endpoints.find((e) => hint?.test(e.id) && methods.includes(e.method)) ?? lib?.endpoints.find((e) => methods.includes(e.method));

const success = (name: string, okText: string, extra: Step[] = []): Step => ({
  id: newId("if"),
  kind: "if",
  condition: { value: `{{${name}}}`, op: "success" },
  then: [{ id: newId("message"), kind: "message", style: "success", title: "Success", text: `{{${name}.message ?? ${okText}}}` }, ...extra],
  else: [{ id: newId("message"), kind: "message", style: "error", title: "Failed", text: `{{${name}.error ?? Try again later}}` }],
});

/** Ready-made flows for the most common jobs, so nobody starts from an empty page. */
export function templates(mode: "press" | "check", c: TplCtx): Template[] {
  if (mode === "check") {
    const ep = pickEp(c.lib, ["GET"], /check|cek|find|get|item/i);
    const f = c.field ?? "value";
    return [
      {
        id: "lookup",
        title: "Look it up in your API",
        text: "Calls your API with what was typed or scanned. ✓ shows the API's message, ✗ its error. Buttons on this screen can use the result.",
        blocks: ["Call API"],
        build: () => [{ id: newId("callApi"), kind: "callApi", endpoint: ep?.id ?? "", saveAs: f.replace(/[^A-Za-z0-9_]/g, "") + "Check", onFail: "stop", params: ep ? Object.fromEntries([...ep.path.matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g)].map((m) => [m[1], `{{form.${f}}}`])) : {} }],
      },
      {
        id: "format",
        title: "Check the format only",
        text: "No API call. Shows ✗ when the value doesn't look right, for example a code that must start with BRG-.",
        blocks: ["Validate input"],
        build: () => [{ id: newId("validate"), kind: "validate", rules: [{ field: f, required: true, minLength: 3 }] }],
      },
    ];
  }
  const [a, b] = c.fields;
  const post = pickEp(c.lib, ["POST"], /create|add|save|simpan|tambah/i);
  const put = pickEp(c.lib, ["PUT", "PATCH"], /update|edit|ganti|ubah/i);
  const login = pickEp(c.lib, ["POST"], /login|auth|signin|masuk/i);
  const del = pickEp(c.lib, ["DELETE"]);
  const body = Object.fromEntries(c.fields.map((f) => [f, `{{form.${f}}}`]));
  return [
    {
      id: "send",
      title: "Send the form to your API",
      text: "Checks the fields are filled, sends them, then shows your API's message and clears the form.",
      blocks: ["Validate input", "Call API", "If / Else", "Success or failure pop-up", "Clear form"],
      build: () => [
        { id: newId("validate"), kind: "validate", rules: c.fields.map((field) => ({ field, required: true })) },
        { id: newId("callApi"), kind: "callApi", endpoint: post?.id ?? "", body, saveAs: "result", onFail: "continue" },
        success("result", "Saved", [{ id: newId("clearForm"), kind: "clearForm" }]),
      ],
    },
    {
      id: "oldnew",
      title: "Check an old value, then save a new one",
      text: "For swaps like an old code and a new code: the new one must be filled and different, then both go to your API.",
      blocks: ["Validate input", "Call API", "If / Else", "Pop-ups"],
      build: () => [
        { id: newId("validate"), kind: "validate", rules: [{ field: b ?? a ?? "newValue", required: true, ...(a && b ? { notEqualsField: a } : {}) }] },
        { id: newId("callApi"), kind: "callApi", endpoint: put?.id ?? "", body: a && b ? { old: `{{form.${a}}}`, new: `{{form.${b}}}` } : body, saveAs: "result", onFail: "continue" },
        success("result", "Changed", [{ id: newId("clearForm"), kind: "clearForm" }]),
      ],
    },
    {
      id: "login",
      title: "Log in and keep the token",
      text: "Sends the sign-in fields to your API, keeps the token it returns in the app, and opens the first screen.",
      blocks: ["Validate input", "Call API", "If / Else", "Set value (app)", "Go to screen"],
      build: () => [
        { id: newId("validate"), kind: "validate", rules: c.fields.map((field) => ({ field, required: true })) },
        { id: newId("callApi"), kind: "callApi", endpoint: login?.id ?? "", body, saveAs: "login", onFail: "continue" },
        {
          id: newId("if"),
          kind: "if",
          condition: { value: "{{login}}", op: "success" },
          then: [
            { id: newId("setValue"), kind: "setValue", target: "app", name: "token", value: "{{login.data.token}}" },
            { id: newId("navigate"), kind: "navigate", screen: c.firstScreen },
          ],
          else: [{ id: newId("message"), kind: "message", style: "error", title: "Can't sign in", text: "{{login.error ?? Check your details}}" }],
        },
      ],
    },
    {
      id: "delete",
      title: "Ask, then delete",
      text: "Asks “Are you sure?”, deletes through your API, shows a short note and goes back.",
      blocks: ["Ask to confirm", "Call API", "Toast", "Go back"],
      build: () => [
        { id: newId("confirm"), kind: "confirm", title: "Delete this?", text: "It can't be undone.", okLabel: "Delete" },
        { id: newId("callApi"), kind: "callApi", endpoint: del?.id ?? "", params: { id: "{{params.id}}" }, saveAs: "deleted", onFail: "stop" },
        { id: newId("message"), kind: "message", style: "toast", text: "{{deleted.message ?? Deleted}}" },
        { id: newId("goBack"), kind: "goBack" },
      ],
    },
    {
      id: "total",
      title: "Work out a total and save it on the phone",
      text: "Multiplies two fields, saves the row in the app's own data, and confirms. No API needed.",
      blocks: ["Set value (calculate)", "Save data", "Success pop-up", "Clear form"],
      build: () => [
        { id: newId("setValue"), kind: "setValue", target: "form", name: "total", value: `{{form.${a ?? "qty"}}} * {{form.${b ?? "price"}}}`, math: true },
        { id: newId("record"), kind: "record", op: "create", source: c.sources[0] ?? "", values: { ...body, total: "{{form.total}}" }, saveAs: "saved", onFail: "stop" },
        { id: newId("message"), kind: "message", style: "success", title: "Saved", text: "Total: {{form.total}}" },
        { id: newId("clearForm"), kind: "clearForm" },
      ],
    },
  ];
}

/** Things to fix in each block, shown on the block so nobody has to guess why a run fails. */
export function warnings(steps: Step[], c: { lib?: ApiLibrary; sources: string[]; screens: string[]; fields: string[]; savedOutside: string[] }): Map<string, string> {
  const out = new Map<string, string>();
  const seen = new Set(c.savedOutside);
  const walk = (list: Step[]) => {
    for (const s of list) {
      switch (s.kind) {
        case "validate":
          if (!s.rules.length) out.set(s.id, "Add at least one rule");
          else if (s.rules.some((r) => !c.fields.includes(r.field))) out.set(s.id, "A rule checks a field that isn't on this screen");
          break;
        case "callApi":
          if (!c.lib?.endpoints.length) out.set(s.id, "Add an endpoint under Your API first");
          else if (!c.lib.endpoints.some((e) => e.id === s.endpoint)) out.set(s.id, "Choose an endpoint");
          if (s.saveAs) seen.add(s.saveAs);
          break;
        case "record":
          if (!c.sources.includes(s.source)) out.set(s.id, c.sources.length ? "Choose the data to save to" : "Add data under Data first");
          else if (s.op !== "create" && !s.recordId) out.set(s.id, "Choose which record");
          if (s.saveAs) seen.add(s.saveAs);
          break;
        case "if": {
          const m = s.condition.value.match(/^\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}$/);
          if ((s.condition.op === "success" || s.condition.op === "failed") && m && !seen.has(m[1]))
            out.set(s.id, `Nothing earlier saves “${m[1]}”. Put a Call API block above with Save result as “${m[1]}”.`);
          walk(s.then);
          walk(s.else);
          break;
        }
        case "message":
          if (!s.text.trim()) out.set(s.id, "Write the message");
          break;
        case "navigate":
          if (!c.screens.includes(s.screen)) out.set(s.id, "Choose a screen");
          break;
        case "setValue":
          if (!s.name) out.set(s.id, "Give the value a name");
          if (s.target === "var") seen.add(s.name);
          break;
        case "forEach":
          seen.add(s.as);
          walk(s.steps);
          break;
        default:
          break;
      }
    }
  };
  walk(steps);
  return out;
}
