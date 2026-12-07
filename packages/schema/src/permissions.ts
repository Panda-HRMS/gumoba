import type { AppSchema } from "./app";
import { ALL_PERMISSIONS, entryOf } from "./catalog";
import { walk } from "./validate";

const PREFIX = "android.permission.";

export function permissionsFor(schema: AppSchema): { required: string[]; blocked: string[] } {
  const required = new Set<string>();
  for (const screen of schema.screens) {
    walk(screen.root, (node) => {
      entryOf(node.type).permissions?.forEach((p) => required.add(p));
      if (node.onPress?.action === "notify") required.add("POST_NOTIFICATIONS");
    });
  }
  const blocked = ALL_PERMISSIONS.filter((p) => !required.has(p));
  return {
    required: [...required].map((p) => PREFIX + p),
    blocked: blocked.map((p) => PREFIX + p),
  };
}
