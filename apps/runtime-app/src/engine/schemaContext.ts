import { createContext, useContext } from "react";
import type { AppSchema } from "../types";

export const SchemaContext = createContext<AppSchema | null>(null);

export function useAppSchema(): AppSchema {
  const s = useContext(SchemaContext);
  if (!s) throw new Error("SchemaContext missing");
  return s;
}

export const TABS_ROUTE = "__tabs";
