import { cp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Branding, TargetConfig, resolveOrientation, toBuildProperties } from "@builder/models";
import { permissionsFor, validateSchema } from "@builder/schema";
import type { WorkerConfig } from "./config";
import type { Job, ProjectInfo } from "./queue";

export type TenantConfig = ReturnType<typeof tenantConfig>;

export function tenantConfig(job: Job, p: ProjectInfo, apiUrl: string) {
  const target = TargetConfig.parse(job.target);
  const v = validateSchema(job.schema_snapshot);
  if (!v.ok) throw new Error("SCHEMA_INVALID");
  const perms = permissionsFor(v.schema);
  return {
    slug: p.slug,
    name: v.schema.app.name,
    androidPackage: p.android_package,
    easProjectId: p.eas_project_id,
    apiUrl,
    dataKey: p.data_key,
    orientation: resolveOrientation(target),
    supportsTablet: target.deviceType !== "phone",
    buildProperties: toBuildProperties(target),
    blockedPermissions: perms.blocked,
    branding: Branding.parse(p.branding ?? {}),
    schema: v.schema,
  };
}

const ASSET_FILES: Record<string, string> = { icon: "icon.png", adaptive: "adaptive-icon.png", splash: "splash.png" };

export async function prepare(
  cfg: WorkerConfig,
  job: Job,
  tenant: TenantConfig,
  nodeModules = true,
  images: { kind: string; data: Buffer }[] = [],
): Promise<string> {
  const dir = join(cfg.workDir, job.id);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  await cp(cfg.templateDir, dir, {
    recursive: true,
    filter: (src) => !/(^|\/)(node_modules|\.expo|android|ios|dist)(\/|$)/.test(src.slice(cfg.templateDir.length)),
  });
  await writeFile(join(dir, "builder.config.json"), JSON.stringify(tenant, null, 2));
  // The app's own icon and splash replace the template images.
  for (const img of images) {
    const file = ASSET_FILES[img.kind];
    if (file) await writeFile(join(dir, "assets", file), img.data);
  }
  if (nodeModules) await symlink(join(cfg.templateDir, "node_modules"), join(dir, "node_modules")).catch(() => undefined);
  return dir;
}
