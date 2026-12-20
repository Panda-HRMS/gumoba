import { z } from "zod";

export const Id = z.uuid();
export const Iso = z.string();
export const ChartPoint = z.object({ label: z.string(), value: z.number() });

export type ChartPoint = z.infer<typeof ChartPoint>;

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}
