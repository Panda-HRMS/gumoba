import type { AppSchema } from "./app";

export function blankSchema(name: string): AppSchema {
  return {
    schemaVersion: 2,
    app: { name, initialScreen: "main" },
    dataSources: [],
    screens: [{ id: "main", title: "Home", root: { type: "stack", children: [] } }],
  };
}
