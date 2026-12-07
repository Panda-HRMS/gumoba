import { createWriteStream, existsSync } from "node:fs";
import { mkdir, readFile, readdir, rename, rm, statfs } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import type { Pool } from "pg";
import { RunError, run } from "./exec";

export const SDK_HOME = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? "/opt/android-sdk";
const REPO = "https://dl.google.com/android/repository/";
const REQUIRED: { pkg: string[]; dir: (p: string) => string }[] = [
  { pkg: ["platform-tools"], dir: () => "platform-tools" },
  { pkg: ["platforms;android-37", "platforms;android-36"], dir: (p) => join("platforms", p.split(";")[1]) },
  { pkg: ["build-tools;37.0.0", "build-tools;36.0.0"], dir: (p) => join("build-tools", p.split(";")[1]) },
];
const OPTIONAL = ["ndk;27.1.12297006", "cmake;3.22.1"];
const CHECKS = ["licenses", "platform-tools", join("cmdline-tools", "latest", "bin", "sdkmanager")];
const MIN_FREE_GB = 8;

export type SdkWanted = { enabled: boolean; requestId: string };
export type SdkStatus = {
  state: "missing" | "installing" | "ready" | "failed" | "removing";
  requestId?: string;
  message?: string;
  log?: string;
  sizeMb?: number;
  at: string;
};

export const missingParts = () => CHECKS.filter((p) => !existsSync(join(SDK_HOME, p)));
export const sdkReady = () => missingParts().length === 0;

export async function sdkOnVolume(): Promise<boolean | null> {
  try {
    const info = await readFile("/proc/self/mountinfo", "utf8");
    return info.split("\n").some((line) => line.split(" ")[4] === SDK_HOME);
  } catch {
    return null;
  }
}

export async function getState<T>(db: Pool, key: string): Promise<T | undefined> {
  return (await db.query<{ value: T }>("SELECT value FROM system_state WHERE key = $1", [key])).rows[0]?.value;
}

export async function setState(db: Pool, key: string, value: unknown): Promise<void> {
  await db.query(
    "INSERT INTO system_state (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = $2::jsonb, updated_at = now()",
    [key, JSON.stringify(value)],
  );
}

async function sizeMb(): Promise<number | undefined> {
  try {
    const out = await run("du", ["-sm", SDK_HOME], { cwd: "/", timeoutMs: 120_000, onData: () => undefined });
    return Number(out.split(/\s+/)[0]) || undefined;
  } catch {
    return undefined;
  }
}

const FALLBACK_TOOLS = "commandlinetools-linux-13114758_latest.zip";

async function get(url: string): Promise<Response> {
  try {
    return await fetch(url);
  } catch (e) {
    const cause = (e as { cause?: { code?: string; message?: string } }).cause;
    throw new RunError("SDK_DOWNLOAD_FAILED", `could not reach ${new URL(url).host} (${cause?.code ?? cause?.message ?? (e as Error).message}). Check the server's internet access`);
  }
}

async function latestCmdlineTools(write: (s: string) => void): Promise<string> {
  try {
    return await readCmdlineToolsUrl();
  } catch (e) {
    write(`Could not read the latest tools version (${(e as Error).message}). Using ${FALLBACK_TOOLS}.\n`);
    return REPO + FALLBACK_TOOLS;
  }
}

async function readCmdlineToolsUrl(): Promise<string> {
  const res = await get(`${REPO}repository2-3.xml`);
  if (!res.ok) throw new RunError("SDK_DOWNLOAD_FAILED", `could not read the Android repository (HTTP ${res.status})`);
  const xml = await res.text();
  const block = /<remotePackage path="cmdline-tools;latest">([\s\S]*?)<\/remotePackage>/.exec(xml)?.[1] ?? "";
  for (const archive of block.split("<archive>").slice(1)) {
    if (!/<host-os>linux<\/host-os>/.test(archive)) continue;
    const url = /<url>([^<]+)<\/url>/.exec(archive)?.[1];
    if (url) return url.startsWith("http") ? url : REPO + url;
  }
  throw new RunError("SDK_DOWNLOAD_FAILED", "could not find the Linux command-line tools in the Android repository");
}

export async function installSdk(db: Pool, requestId: string): Promise<void> {
  let log = "";
  const write = (s: string) => {
    log = (log + s).slice(-20_000);
  };
  const report = (patch: Partial<SdkStatus>) =>
    setState(db, "androidSdk.status", { state: "installing", requestId, log, at: new Date().toISOString(), ...patch } satisfies SdkStatus).catch(() => undefined);
  const timer = setInterval(() => void report({}), 2000);
  const opts = { cwd: "/", timeoutMs: 40 * 60_000, onData: write };

  try {
    await report({ message: "Checking free disk space" });
    await mkdir(SDK_HOME, { recursive: true });
    const fs = await statfs(SDK_HOME);
    const freeGb = (fs.bavail * fs.bsize) / 1024 ** 3;
    if (freeGb < MIN_FREE_GB) throw new RunError("SDK_NO_SPACE", `only ${freeGb.toFixed(1)} GB free, the Android SDK needs at least ${MIN_FREE_GB} GB`);

    if (!existsSync(join(SDK_HOME, "cmdline-tools", "latest", "bin", "sdkmanager"))) {
      await report({ message: "Downloading command-line tools" });
      const url = await latestCmdlineTools(write);
      write(`Downloading ${url}\n`);
      const zip = "/tmp/android-cmdline-tools.zip";
      const res = await get(url);
      if (!res.ok || !res.body) throw new RunError("SDK_DOWNLOAD_FAILED", `download failed (HTTP ${res.status})`);
      await pipeline(Readable.fromWeb(res.body as ReadableStream), createWriteStream(zip));

      const tmp = join(SDK_HOME, ".cmdline-tools-new");
      await rm(tmp, { recursive: true, force: true });
      await run("unzip", ["-q", "-o", zip, "-d", tmp], opts);
      await rm(join(SDK_HOME, "cmdline-tools", "latest"), { recursive: true, force: true });
      await mkdir(join(SDK_HOME, "cmdline-tools"), { recursive: true });
      await rename(join(tmp, "cmdline-tools"), join(SDK_HOME, "cmdline-tools", "latest"));
      await rm(tmp, { recursive: true, force: true });
      await rm(zip, { force: true });
    } else {
      write("Command-line tools already present, skipping download.\n");
    }

    const sdkmanager = join(SDK_HOME, "cmdline-tools", "latest", "bin", "sdkmanager");
    const sdk = (args: string[], input?: string) => run(sdkmanager, [`--sdk_root=${SDK_HOME}`, ...args], { ...opts, input });

    await report({ message: "Accepting Android SDK licenses" });
    await sdk(["--licenses"], "y\n".repeat(50)).catch((e: Error) => write(`\n${e.message}\n`));
    if (!existsSync(join(SDK_HOME, "licenses"))) throw new RunError("SDK_LICENSES", "the Android SDK licenses were not accepted. See the log above");

    for (const item of REQUIRED) {
      let done = false;
      for (const pkg of item.pkg) {
        await report({ message: `Installing ${pkg}` });
        await sdk([pkg], "y\n".repeat(5)).catch((e: Error) => write(`\n${e.message}\n`));
        if (existsSync(join(SDK_HOME, item.dir(pkg)))) {
          done = true;
          break;
        }
        write(`\n${pkg} was not installed, trying the next version.\n`);
      }
      if (!done && item.pkg[0] === "platform-tools") throw new RunError("SDK_INSTALL_FAILED", "platform-tools could not be installed. See the log above");
      if (!done) write(`\nNone of ${item.pkg.join(", ")} installed. Gradle downloads it during the first build.\n`);
    }
    for (const pkg of OPTIONAL) {
      await report({ message: `Installing ${pkg}` });
      await sdk([pkg], "y\n".repeat(5)).catch((e: Error) => write(`\nSkipped ${pkg}: ${e.message}. Gradle downloads it when needed.\n`));
    }

    const missing = missingParts();
    if (missing.length) throw new RunError("SDK_INSTALL_FAILED", `the install finished but these are missing: ${missing.join(", ")}`);
    clearInterval(timer);
    await setState(db, "androidSdk.status", { state: "ready", requestId, log, message: "Installed", sizeMb: await sizeMb(), at: new Date().toISOString() } satisfies SdkStatus);
  } catch (e) {
    clearInterval(timer);
    const msg = e instanceof Error ? e.message : String(e);
    write(`\n${msg}\n`);
    await setState(db, "androidSdk.status", { state: "failed", requestId, log, message: msg, at: new Date().toISOString() } satisfies SdkStatus);
  }
}

export async function removeSdk(db: Pool, requestId: string): Promise<void> {
  await setState(db, "androidSdk.status", { state: "removing", requestId, message: "Removing files", at: new Date().toISOString() } satisfies SdkStatus);
  try {
    for (const name of await readdir(SDK_HOME).catch(() => [] as string[])) await rm(join(SDK_HOME, name), { recursive: true, force: true });
    await setState(db, "androidSdk.status", { state: "missing", requestId, message: "Removed", at: new Date().toISOString() } satisfies SdkStatus);
  } catch (e) {
    await setState(db, "androidSdk.status", { state: "failed", requestId, message: (e as Error).message, at: new Date().toISOString() } satisfies SdkStatus);
  }
}

let busy: Promise<void> | null = null;
export const sdkBusy = () => busy !== null;

export async function syncSdk(db: Pool): Promise<void> {
  if (busy) return;
  const wanted = await getState<SdkWanted>(db, "androidSdk.wanted");
  const status = await getState<SdkStatus>(db, "androidSdk.status");
  const ready = sdkReady();

  if (wanted && status?.requestId !== wanted.requestId) {
    if (wanted.enabled && !ready) busy = installSdk(db, wanted.requestId);
    else if (!wanted.enabled && ready) busy = removeSdk(db, wanted.requestId);
    else await setState(db, "androidSdk.status", { state: ready ? "ready" : "missing", requestId: wanted.requestId, sizeMb: ready ? await sizeMb() : undefined, at: new Date().toISOString() } satisfies SdkStatus);
    if (busy) busy.finally(() => (busy = null));
    return;
  }
  const actual = ready ? "ready" : "missing";
  if (!status || (status.state !== actual && (ready || status.state !== "failed"))) {
    const lost = status?.state === "ready" && !ready;
    const onVolume = await sdkOnVolume();
    const message = lost
      ? onVolume === false
        ? `The SDK files disappeared from ${SDK_HOME}. That folder is not on a Docker volume, so recreating the worker container deleted them. Update docker-compose.yml so the worker mounts android-sdk:${SDK_HOME}, then install again.`
        : `Missing from ${SDK_HOME}: ${missingParts().join(", ")}. Install again to repair it.`
      : undefined;
    await setState(db, "androidSdk.status", { state: actual, requestId: status?.requestId, message, sizeMb: ready ? await sizeMb() : undefined, at: new Date().toISOString() } satisfies SdkStatus);
  }
}
