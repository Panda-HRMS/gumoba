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
