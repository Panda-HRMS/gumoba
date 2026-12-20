// Copies the Ionicons SVGs into public/ so the builder preview shows the same icons as the app.
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
// npm workspaces hoist packages, so look in this app's node_modules and then upwards.
let dir = join(here, "..");
let src = "";
for (let i = 0; i < 5 && !src; i++, dir = join(dir, "..")) {
  const candidate = join(dir, "node_modules/ionicons/dist/svg");
  if (existsSync(candidate)) src = candidate;
}
const out = join(here, "../public/ionicons");
if (!src) throw new Error("Ionicons SVGs not found. Run npm install first.");
mkdirSync(out, { recursive: true });
cpSync(src, out, { recursive: true });
console.log(`ionicons copied to ${out}`);
