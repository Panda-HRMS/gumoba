import { z } from "zod";
import { ActionSchema } from "./actions";
import { NodeSchema } from "./nodes";
import { ApiLibrarySchema } from "./workflow/schema";

const ident = z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/).max(63);
const color = z.string().regex(/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/);

export const FieldSchema = z.strictObject({
  name: ident,
  type: z.enum(["text", "number", "boolean", "date", "image"]),
  required: z.boolean().optional(),
});

export const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
const headerName = z.string().regex(/^[A-Za-z0-9-]+$/, "Header names use letters, digits and dashes").max(64);

/** One call to the API. `path` is added to the source URL, or is a full https URL. `{id}` is replaced with the record id. */
export const EndpointSchema = z.strictObject({
  method: z.enum(HTTP_METHODS).optional(),
  path: z.string().max(300).optional(),
  responsePath: z.string().max(120).optional(),
  bodyWrap: z.string().max(60).optional(),
});

export const ApiConfigSchema = z.strictObject({
  headers: z.record(headerName, z.string().max(2000)).optional(),
  query: z.record(z.string().max(64), z.string().max(500)).optional(),
  idField: z.string().max(60).optional(),
  timeoutSeconds: z.number().int().min(1).max(120).optional(),
  retries: z.number().int().min(0).max(5).optional(),
  list: EndpointSchema.optional(),
  create: EndpointSchema.optional(),
  update: EndpointSchema.optional(),
  remove: EndpointSchema.optional(),
});

export const DataSourceSchema = z.strictObject({
  id: ident,
  provider: z.enum(["sqlite", "rest", "supabase", "firebase", "platform"]),
  collection: ident.optional(),
  fields: z.array(FieldSchema).max(100).optional(),
  url: z.string().refine((u) => u.startsWith("https://"), "Must start with https://").optional(),
  responsePath: z.string().optional(),
  api: ApiConfigSchema.optional(),
  seed: z.array(z.record(z.string(), z.unknown())).max(500).optional(),
});

export const ThemeSchema = z.strictObject({
  primary: color.optional(),
  background: color.optional(),
  surface: color.optional(),
  text: color.optional(),
  muted: color.optional(),
  radius: z.number().min(0).max(40).optional(),
  mode: z.enum(["light", "dark", "auto"]).optional(),
});

const clientId = z.string().regex(/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/, "Paste the full client ID, ending in .apps.googleusercontent.com");

/** Google sign-in. `webClientId` is the "Web application" OAuth client from Google Cloud; Android also needs an Android client with the app's package and SHA-1. */
export const AuthSchema = z.strictObject({
  google: z
    .strictObject({
      enabled: z.boolean(),
      webClientId: clientId,
      iosClientId: clientId.optional(),
    })
    .optional(),
  /** Show a sign-in screen before the app opens. */
  required: z.boolean().optional(),
});

/** Copies the phone's own data (SQLite sources) to the user's Google Drive, in the hidden app folder. */
export const BackupSchema = z.strictObject({
  googleDrive: z.boolean().optional(),
  /** Back up by itself once a day when the app opens. */
  daily: z.boolean().optional(),
});

export const ScreenSchema = z.strictObject({
  id: ident,
  title: z.string(),
  icon: z.string().optional(),
  root: NodeSchema,
});

export const AppSchema = z.strictObject({
  schemaVersion: z.literal(2),
  app: z.strictObject({
    name: z.string().min(1).max(80),
    initialScreen: z.string(),
    theme: ThemeSchema.optional(),
    auth: AuthSchema.optional(),
    backup: BackupSchema.optional(),
    navigation: z
      .strictObject({
        type: z.enum(["stack", "tabs"]),
        tabs: z.array(z.string()).max(5).optional(),
        /** A raised round button in the middle of the tab bar, like a "+" for adding. */
        centerButton: z.strictObject({ icon: z.string().max(60), label: z.string().max(30).optional(), onPress: ActionSchema }).optional(),
      })
      .optional(),
  }),
  /** The app's own API endpoints, called from workflows. */
  api: ApiLibrarySchema.optional(),
  dataSources: z.array(DataSourceSchema).max(50).default([]),
  screens: z.array(ScreenSchema).min(1).max(100),
});

export type AppSchema = z.infer<typeof AppSchema>;
export type Screen = z.infer<typeof ScreenSchema>;
export type DataSource = z.infer<typeof DataSourceSchema>;
export type ApiConfig = z.infer<typeof ApiConfigSchema>;
export type Endpoint = z.infer<typeof EndpointSchema>;
export type Theme = z.infer<typeof ThemeSchema>;
