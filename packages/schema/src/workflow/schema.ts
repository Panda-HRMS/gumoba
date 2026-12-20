import { z } from "zod";
import type { ApiLibrary, Step, Workflow } from "./engine";

const ident = z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/, "Use letters, digits and _, starting with a letter").max(63);
const text = z.string().max(2000);
const strMap = z.record(z.string().max(64), text);
const method = z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]);
const httpUrl = z.string().max(500).refine((u) => /^https?:\/\//.test(u), "Must start with https:// or http://");
const path = z.string().max(300);

export const SuccessRuleSchema = z.strictObject({
  field: z.string().max(120).optional(),
  equals: z.union([z.string().max(200), z.number(), z.boolean()]).optional(),
});

export const ApiEndpointSchema = z.strictObject({
  id: ident,
  label: z.string().max(80).optional(),
  method,
  path,
  query: strMap.optional(),
  headers: z.record(z.string().regex(/^[A-Za-z0-9-]+$/).max(64), text).optional(),
  body: z.record(z.string().max(64), z.unknown()).optional(),
  success: SuccessRuleSchema.optional(),
  messagePath: z.string().max(120).optional(),
  errorPath: z.string().max(120).optional(),
  dataPath: z.string().max(120).optional(),
  sample: z.record(z.string().max(64), z.string().max(500)).optional(),
});

export const ApiLibrarySchema: z.ZodType<ApiLibrary> = z.strictObject({
  baseUrl: httpUrl.optional(),
  headers: z.record(z.string().regex(/^[A-Za-z0-9-]+$/, "Header names use letters, digits and dashes").max(64), text).optional(),
  timeoutSeconds: z.number().int().min(1).max(120).optional(),
  success: SuccessRuleSchema.optional(),
  messagePath: z.string().max(120).optional(),
  errorPath: z.string().max(120).optional(),
  dataPath: z.string().max(120).optional(),
  endpoints: z.array(ApiEndpointSchema).max(200),
});

const RuleSchema = z.strictObject({
  field: ident,
  label: z.string().max(80).optional(),
  required: z.boolean().optional(),
  minLength: z.number().int().min(0).max(10000).optional(),
  maxLength: z.number().int().min(0).max(10000).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  pattern: z.string().max(300).optional(),
  equalsField: ident.optional(),
  notEqualsField: ident.optional(),
  message: z.string().max(200).optional(),
});

const id = z.string().min(1).max(40);

export const StepSchema: z.ZodType<Step> = z.lazy(() =>
  z.discriminatedUnion("kind", [
    z.strictObject({ id, kind: z.literal("validate"), rules: z.array(RuleSchema).max(50) }),
    z.strictObject({
      id,
      kind: z.literal("callApi"),
      // Empty while the user hasn't chosen one yet; the draft can still be saved.
      endpoint: z.union([ident, z.literal("")]),
      params: strMap.optional(),
      query: strMap.optional(),
      body: z.record(z.string().max(64), z.unknown()).optional(),
      saveAs: ident.optional(),
      onFail: z.enum(["stop", "continue"]).optional(),
    }),
    z.strictObject({
      id,
      kind: z.literal("if"),
      condition: z.strictObject({
        value: text,
        op: z.enum(["success", "failed", "equals", "notEquals", "contains", "empty", "notEmpty", "greater", "less"]),
        compare: text.optional(),
      }),
      then: z.array(StepSchema).max(100),
      else: z.array(StepSchema).max(100),
    }),
    z.strictObject({ id, kind: z.literal("setValue"), target: z.enum(["form", "var", "app"]), name: ident, value: text, math: z.boolean().optional() }),
    z.strictObject({
      id,
      kind: z.literal("record"),
      op: z.enum(["create", "update", "delete"]),
      source: z.string().max(64),
      recordId: text.optional(),
      values: z.record(z.string().max(64), z.unknown()).optional(),
      saveAs: ident.optional(),
      onFail: z.enum(["stop", "continue"]).optional(),
    }),
    z.strictObject({ id, kind: z.literal("message"), style: z.enum(["success", "error", "info", "toast"]), title: z.string().max(120).optional(), text }),
    z.strictObject({ id, kind: z.literal("confirm"), title: z.string().max(120), text: text.optional(), okLabel: z.string().max(30).optional() }),
    z.strictObject({ id, kind: z.literal("navigate"), screen: z.string(), params: strMap.optional() }),
    z.strictObject({ id, kind: z.literal("goBack") }),
    z.strictObject({ id, kind: z.literal("clearForm") }),
    z.strictObject({ id, kind: z.literal("refresh"), source: z.string().optional() }),
    z.strictObject({ id, kind: z.literal("wait"), seconds: z.number().min(0).max(30) }),
    z.strictObject({ id, kind: z.literal("forEach"), list: text, as: ident, steps: z.array(StepSchema).max(100) }),
    z.strictObject({ id, kind: z.literal("stop"), text: text.optional() }),
    z.strictObject({ id, kind: z.literal("action"), run: z.record(z.string(), z.unknown()) }),
  ]),
) as z.ZodType<Step>;

export const WorkflowSchema: z.ZodType<Workflow> = z.strictObject({
  loading: z.enum(["button", "modal", "none"]).optional(),
  loadingText: z.string().max(80).optional(),
  steps: z.array(StepSchema).max(200),
});
