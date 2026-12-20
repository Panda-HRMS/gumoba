import { Branding } from "@builder/models";
import { SETTING_KEYS, artifactExtension, type BuildProfile } from "@builder/models";
import type { BuildRow } from "../models/buildModel";
import type { ProjectRow } from "../models/projectModel";
import type { SettingRow } from "../models/settingModel";
import type { UserRow } from "../models/userModel";

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export const userView = (u: UserRow) => ({ id: u.id, email: u.email, role: u.role, createdAt: iso(u.created_at) });

export const projectView = (p: ProjectRow) => ({
  id: p.id,
  slug: p.slug,
  name: p.name,
  androidPackage: p.android_package,
  easProjectId: p.eas_project_id,
  target: p.target,
  schema: p.schema,
  branding: Branding.parse(p.branding ?? {}),
  publishedAt: iso(p.published_at),
  version: p.version,
  createdAt: iso(p.created_at),
  updatedAt: iso(p.updated_at),
});

export const projectSummary = (p: ProjectRow) => {
  const { schema: _s, ...rest } = projectView(p);
  return rest;
};

export const buildView = (b: BuildRow) => ({
  id: b.id,
  projectId: b.project_id,
  platform: b.platform,
  profile: b.profile,
  mode: b.mode,
  status: b.status,
  errorCode: b.error_code,
  artifactUrl: b.artifact_url,
  hasArtifactFile: Boolean(b.artifact_path),
  signingSha1: b.signing_sha1 ?? null,
  artifactExt: artifactExtension(b.profile as BuildProfile),
  target: b.target,
  createdAt: iso(b.created_at),
  startedAt: iso(b.started_at),
  finishedAt: iso(b.finished_at),
});

export const settingViews = (rows: SettingRow[], previews: Map<string, string>) =>
  SETTING_KEYS.map((key) => {
    const row = rows.find((r) => r.key === key);
    return {
      key,
      isSet: Boolean(row),
      preview: row ? (previews.get(key) ?? null) : null,
      updatedAt: row ? iso(row.updated_at) : null,
    };
  });
