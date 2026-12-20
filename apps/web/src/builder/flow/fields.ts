import type { AppSchema, Node, Step } from "@builder/schema";
import { savedNames } from "@builder/schema";

const FIELD_TYPES = new Set(["input", "select", "switch", "scanQr", "imagePicker", "voiceInput"]);

/** The names of the fields on a screen ("Saves as" of inputs, selects and scanners). */
export function formFields(root: Node): { name: string; label: string }[] {
  const out: { name: string; label: string }[] = [];
  const walk = (n: Node) => {
    const name = n.props?.name;
    if (FIELD_TYPES.has(n.type) && typeof name === "string" && name && !out.some((f) => f.name === name)) {
      out.push({ name, label: String(n.props?.label ?? name) });
    }
    n.children?.forEach(walk);
    if (n.item) walk(n.item);
  };
  walk(root);
  return out;
}

/** Names saved by field checks on a screen, so a button can use them ("lama" from the Data lama check). */
export function checkNames(root: Node): string[] {
  const out = new Set<string>();
  const walk = (n: Node) => {
    if (n.onCheck) savedNames(n.onCheck.steps).forEach((x) => out.add(x));
    n.children?.forEach(walk);
    if (n.item) walk(n.item);
  };
  walk(root);
  return [...out];
}

export type PickGroup = { title: string; items: { label: string; value: string }[] };

/** Everything a value can come from, for the value picker. */
export function pickGroups(schema: AppSchema, root: Node, steps: Step[], opts: { inList?: boolean } = {}): PickGroup[] {
  const saved = [...new Set([...checkNames(root), ...savedNames(steps)])];
  const groups: PickGroup[] = [
    { title: "Form", items: formFields(root).map((f) => ({ label: f.label, value: `{{form.${f.name}}}` })) },
    {
      title: "Earlier steps",
      items: saved.flatMap((n) => [
        { label: `${n} › data`, value: `{{${n}.data}}` },
        { label: `${n} › message`, value: `{{${n}.message}}` },
        { label: `${n} › error`, value: `{{${n}.error}}` },
      ]),
    },
    {
      title: "Signed-in user",
      items: schema.app.auth?.google?.enabled
        ? [
            { label: "email", value: "{{user.email}}" },
            { label: "name", value: "{{user.name}}" },
            { label: "id", value: "{{user.id}}" },
          ]
        : [],
    },
    { title: "Saved in the app", items: [{ label: "token", value: "{{app.token}}" }] },
    { title: "Other", items: [{ label: "now (date and time)", value: "{{now}}" }, { label: "today", value: "{{today}}" }, { label: "screen params › id", value: "{{params.id}}" }] },
  ];
  if (opts.inList) groups.splice(1, 0, { title: "This row", items: [{ label: "id", value: "{{item.id}}" }] });
  return groups.filter((g) => g.items.length);
}

/** "{{lama.data.id}}" → "lama › data › id", for chips. */
export function prettyRef(v: string): string {
  const m = v.match(/^\{\{\s*([^{}]+?)\s*\}\}$/);
  return m ? m[1].replace(/\./g, " › ") : v;
}

/** Applies fn to every step in a list, branches and loops included. */
export function mapSteps(steps: Step[], fn: (s: Step) => Step): Step[] {
  return steps.map((s0) => {
    const s = fn(s0);
    if (s.kind === "if") return { ...s, then: mapSteps(s.then, fn), else: mapSteps(s.else, fn) };
    if (s.kind === "forEach") return { ...s, steps: mapSteps(s.steps, fn) };
    return s;
  });
}

/** Keeps workflows working when an endpoint is renamed. */
export function renameEndpoint(schema: AppSchema, from: string, to: string): AppSchema {
  if (from === to) return schema;
  const fix = (s: Step): Step => (s.kind === "callApi" && s.endpoint === from ? { ...s, endpoint: to } : s);
  const walk = (n: Node): Node => ({
    ...n,
    ...(n.workflow ? { workflow: { ...n.workflow, steps: mapSteps(n.workflow.steps, fix) } } : {}),
    ...(n.onCheck ? { onCheck: { ...n.onCheck, steps: mapSteps(n.onCheck.steps, fix) } } : {}),
    ...(n.children ? { children: n.children.map(walk) } : {}),
    ...(n.item ? { item: walk(n.item) } : {}),
  });
  return { ...schema, screens: schema.screens.map((sc) => ({ ...sc, root: walk(sc.root) })) };
}
