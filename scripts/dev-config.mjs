import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { dashboardSchema, permissionsFor, validateSchema } = require("../packages/schema/dist");
const { defaultTarget, resolveOrientation, toBuildProperties } = require("../packages/models/dist");

const schema = dashboardSchema();
const v = validateSchema(schema);
if (!v.ok) throw new Error(JSON.stringify(v.issues, null, 2));

const target = defaultTarget();
const config = {
  slug: "dashboard-demo",
  name: schema.app.name,
  androidPackage: "app.builder.dashboard_demo",
  easProjectId: null,
  apiUrl: process.env.PUBLIC_API_URL ?? "http://10.0.2.2:4000",
  orientation: resolveOrientation(target),
  supportsTablet: target.deviceType !== "phone",
  buildProperties: toBuildProperties(target),
  blockedPermissions: permissionsFor(v.schema).blocked,
  schema: v.schema,
};

const out = join(dirname(fileURLToPath(import.meta.url)), "../apps/runtime-app/builder.config.json");
writeFileSync(out, JSON.stringify(config, null, 2) + "\n");
console.log(`ditulis: ${out}`);
