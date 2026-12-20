// Copies the workflow engine into the phone app, which is built on its own and can't import packages/.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "packages/schema/src/workflow/engine.ts");
const to = join(root, "apps/runtime-app/src/workflow/engine.ts");
mkdirSync(dirname(to), { recursive: true });
copyFileSync(from, to);
console.log("Copied the workflow engine to apps/runtime-app/src/workflow/engine.ts");
