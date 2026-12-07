import { z } from "zod";
import { Id, Iso } from "./common";

export const DataProvider = z.enum(["sqlite", "rest", "supabase", "firebase", "platform"]);

export const Connection = z.object({
  id: Id,
  projectId: Id,
  provider: DataProvider,
  label: z.string(),
  createdAt: Iso,
});

export type DataProvider = z.infer<typeof DataProvider>;
export type Connection = z.infer<typeof Connection>;
