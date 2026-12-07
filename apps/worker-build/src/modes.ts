import { copyFile, mkdir, readdir } from "node:fs/promises";
import { join } from "node:path";
import { artifactExtension } from "@builder/models";
import type { WorkerConfig } from "./config";
import { RunError, run, type RunOpts } from "./exec";
import type { Job } from "./queue";

export type ModeResult = { artifactUrl?: string; artifactPath?: string };
type Ctx = { cfg: WorkerConfig; job: Job; dir: string; token?: string; io: Pick<RunOpts, "onData" | "shouldAbort"> };

export const EAS_CLI = "eas-cli@28";

const base = ({ cfg, dir, io }: Ctx, env: NodeJS.ProcessEnv = {}): RunOpts => ({
  cwd: dir,
  env,
  timeoutMs: cfg.timeoutMs,
  ...io,
});

export async function easCloud(c: Ctx): Promise<ModeResult> {
  if (!c.token) throw new RunError("EXPO_TOKEN_MISSING", "no Expo token saved");
  const env = { EXPO_TOKEN: c.token, EAS_NO_VCS: "1" };
  const out = await run(
    "npx",
    ["--yes", EAS_CLI, "build", "--platform", c.job.platform, "--profile", c.job.profile, "--non-interactive", "--json", "--wait"],
    base(c, env),
  );
  const start = out.indexOf("[");
  const end = out.lastIndexOf("]");
  if (start < 0 || end < start) throw new RunError("BUILD_FAILED", "could not read the EAS output", out);
  const builds = JSON.parse(out.slice(start, end + 1)) as { artifacts?: { buildUrl?: string } }[];
  const url = builds[0]?.artifacts?.buildUrl;
  if (!url) throw new RunError("BUILD_FAILED", "EAS returned no download link", out);
  return { artifactUrl: url };
}

export async function easLocal(c: Ctx): Promise<ModeResult> {
  if (!c.token) throw new RunError("EXPO_TOKEN_MISSING", "no Expo token saved");
  const ext = artifactExtension(c.job.profile);
  const outFile = join(c.dir, `out.${ext}`);
  await run(
    "npx",
    ["--yes", EAS_CLI, "build", "--platform", c.job.platform, "--profile", c.job.profile, "--local", "--non-interactive", "--output", outFile],
    base(c, { EXPO_TOKEN: c.token, EAS_NO_VCS: "1" }),
  );
  return { artifactPath: await store(c, outFile, ext) };
}

export async function gradle(c: Ctx): Promise<ModeResult> {
  const ext = artifactExtension(c.job.profile);
  const env = { GRADLE_OPTS: `-Xmx${c.cfg.gradleMemory} -Dorg.gradle.daemon=false` };
  await run("npx", ["expo", "prebuild", "--platform", "android", "--no-install", "--clean"], base(c, env));
  const task = ext === "aab" ? "bundleRelease" : "assembleRelease";
  await run("./gradlew", [task, "--no-daemon", "--console=plain"], { ...base(c, env), cwd: join(c.dir, "android") });
  const sub = ext === "aab" ? "bundle/release" : "apk/release";
  const dir = join(c.dir, "android/app/build/outputs", sub);
  const file = (await readdir(dir)).find((f) => f.endsWith(`.${ext}`));
  if (!file) throw new RunError("BUILD_FAILED", "no APK/AAB found after the build");
  return { artifactPath: await store(c, join(dir, file), ext) };
}

async function store(c: Ctx, from: string, ext: string): Promise<string> {
  await mkdir(c.cfg.artifactDir, { recursive: true });
  const to = join(c.cfg.artifactDir, `${c.job.id}.${ext}`);
  await copyFile(from, to);
  return to;
}

export const MODES = { "eas-cloud": easCloud, local: easLocal, gradle } as const;
