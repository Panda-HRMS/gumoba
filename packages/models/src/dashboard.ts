import { z } from "zod";
import { ChartPoint } from "./common";

export const DashboardStats = z.object({
  totals: z.object({
    projects: z.number(),
    builds: z.number(),
    buildsDone: z.number(),
    buildsFailed: z.number(),
  }),
  buildsByStatus: z.array(ChartPoint),
  buildsPerDay: z.array(ChartPoint),
  projectsByDevice: z.array(ChartPoint),
});

export type DashboardStats = z.infer<typeof DashboardStats>;
