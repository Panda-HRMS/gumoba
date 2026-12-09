import { z } from "zod";

const values = z.record(z.string(), z.unknown()).optional();

export const ActionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("navigate"),
    screen: z.string(),
    params: z.record(z.string(), z.unknown()).optional(),
  }),
  z.strictObject({ action: z.literal("goBack") }),
  z.strictObject({
    action: z.literal("createRecord"),
    source: z.string(),
    values,
    goBackAfter: z.boolean().optional(),
  }),
  z.strictObject({ action: z.literal("updateRecord"), source: z.string(), id: z.string(), values }),
  z.strictObject({ action: z.literal("deleteRecord"), source: z.string(), id: z.string(), confirm: z.boolean().optional() }),
  z.strictObject({
    action: z.literal("request"),
    source: z.string(),
    method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
    path: z.string().max(300).optional(),
    values,
    successMessage: z.string().max(200).optional(),
    refresh: z.boolean().optional(),
    goBackAfter: z.boolean().optional(),
  }),
  z.strictObject({ action: z.literal("signIn"), provider: z.literal("google").optional() }),
  z.strictObject({ action: z.literal("signOut") }),
  z.strictObject({ action: z.literal("backupNow") }),
  z.strictObject({ action: z.literal("restoreBackup") }),
  z.strictObject({ action: z.literal("showToast"), message: z.string() }),
  z.strictObject({
    action: z.literal("openUrl"),
    url: z.string().refine((u) => u.startsWith("https://") || u.startsWith("$"), "Must start with https://"),
  }),
  z.strictObject({ action: z.literal("notify"), title: z.string(), body: z.string() }),
]);

export type Action = z.infer<typeof ActionSchema>;
