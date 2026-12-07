import type { Ctx } from "../app";
import { statsModel } from "../models/statsModel";

export const dashboardController = ({ db }: Ctx) => {
  const stats = statsModel(db);
  return { async get() { return stats.dashboard(); } };
};
