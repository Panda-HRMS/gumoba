import { z } from "zod";
import { Id, Iso } from "./common";
import { TargetConfig } from "./target";

export const BuildPlatform = z.enum(["android", "ios"]);
export const BuildProfile = z.enum(["development", "preview", "production"]);
export const BuildMode = z.enum(["eas-cloud", "local", "gradle"]);
export const BuildStatus = z.enum(["queued", "running", "done", "failed", "canceled"]);

export const Build = z.object({
  id: Id,
  projectId: Id,
  platform: BuildPlatform,
  profile: BuildProfile,
  mode: BuildMode,
  status: BuildStatus,
  errorCode: z.string().nullable(),
  artifactUrl: z.string().nullable(),
  hasArtifactFile: z.boolean(),
  signingSha1: z.string().nullable().optional(),
  target: TargetConfig,
  createdAt: Iso,
  startedAt: Iso.nullable(),
  finishedAt: Iso.nullable(),
});

export const CreateBuildInput = z.object({
  platform: BuildPlatform.default("android"),
  profile: BuildProfile.default("preview"),
  mode: BuildMode.default("eas-cloud"),
});

export type BuildPlatform = z.infer<typeof BuildPlatform>;
export type BuildProfile = z.infer<typeof BuildProfile>;
export type BuildMode = z.infer<typeof BuildMode>;
export type BuildStatus = z.infer<typeof BuildStatus>;
export type Build = z.infer<typeof Build>;
export type CreateBuildInput = z.infer<typeof CreateBuildInput>;

export const artifactExtension = (profile: BuildProfile) => (profile === "production" ? "aab" : "apk");
