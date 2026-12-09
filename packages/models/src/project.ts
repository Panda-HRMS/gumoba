import { z } from "zod";
import { Branding } from "./branding";
import { Id, Iso, slugify } from "./common";
import { TargetConfig } from "./target";

export const Slug = z
  .string()
  .min(2)
  .max(50)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const AndroidPackage = z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/, "Use a package name like com.company.app");

export const Project = z.object({
  id: Id,
  slug: Slug,
  name: z.string(),
  androidPackage: AndroidPackage,
  easProjectId: z.string().nullable(),
  target: TargetConfig,
  schema: z.unknown(),
  branding: Branding.optional(),
  publishedAt: Iso.nullable(),
  version: z.number().int(),
  createdAt: Iso,
  updatedAt: Iso,
});

export const CreateProjectInput = z.object({
  name: z.string().min(1).max(80),
  slug: Slug.optional(),
  androidPackage: AndroidPackage.optional(),
  target: TargetConfig.optional(),
});

export const UpdateProjectInput = z
  .object({
    name: z.string().min(1).max(80),
    androidPackage: AndroidPackage,
    easProjectId: z.string().min(1).nullable(),
    target: TargetConfig,
    schema: z.unknown(),
    branding: Branding,
  })
  .partial();

export type Project = z.infer<typeof Project>;
export type CreateProjectInput = z.infer<typeof CreateProjectInput>;
export type UpdateProjectInput = z.infer<typeof UpdateProjectInput>;

export function defaultPackage(slug: string): string {
  const seg = slug.replace(/-/g, "_");
  return `app.builder.${/^[a-z]/.test(seg) ? seg : `a${seg}`}`;
}

export function slugFromName(name: string): string {
  const s = slugify(name);
  return s.length >= 2 ? s : `app-${s || "baru"}`;
}
