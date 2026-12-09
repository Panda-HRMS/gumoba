import { rm } from "node:fs/promises";
import type { Pool } from "pg";
import { decrypt } from "@builder/core";
import type { WorkerConfig } from "./config";
import { RunError } from "./exec";
import { MODES } from "./modes";
import * as q from "./queue";
import { fetchArtifact, signingSha1 } from "./signing";
import { prepare, tenantConfig } from "./tenant";
import { sdkBusy, sdkReady } from "./sdk";

function checkAndroidSdk() {
  if (sdkBusy()) throw new RunError("ANDROID_SDK_MISSING", "the Android SDK is still being installed or removed. Watch its progress in Settings");
  if (!sdkReady()) throw new RunError("ANDROID_SDK_MISSING", "this worker has no Android SDK. Install it in Settings, or use EAS Cloud");
}

async function easToken(db: Pool, cfg: WorkerConfig): Promise<string> {
  const enc = await q.setting(db, "eas.token");
  if (!enc) throw new RunError("EXPO_TOKEN_MISSING", "no Expo token saved");
  try {
    return decrypt(enc, cfg.secretKey);
  } catch {
    throw new RunError("SECRET_DECRYPT_FAILED", "server and worker use different encryption keys");
  }
}

export async function runJob(db: Pool, cfg: WorkerConfig, job: q.Job): Promise<void> {
  let buffer = "";
  const flush = async () => {
    if (!buffer) return;
    const chunk = buffer;
    buffer = "";
    await q.appendLog(db, job.id, chunk).catch(() => undefined);
  };
  const timer = setInterval(flush, 700);
  const io = {
    onData: (s: string) => {
      buffer += s;
    },
    shouldAbort: () => q.isCanceled(db, job.id),
  };
  let dir: string | undefined;

  try {
    const info = await q.project(db, job.project_id);
    const usesEas = job.mode !== "gradle";
    if (usesEas && !info.eas_project_id) throw new RunError("EAS_PROJECT_NOT_INITIALIZED", "add the EAS project ID in App info");
    if (job.mode !== "eas-cloud") checkAndroidSdk();
    const token = usesEas ? await easToken(db, cfg) : undefined;

    const tenant = tenantConfig(job, info, cfg.publicApiUrl);
    const images = await q.assets(db, job.project_id);
    if (images.length) buffer += `[builder] Using the app's own ${images.map((i) => i.kind).join(", ")} image${images.length > 1 ? "s" : ""}\n`;
    dir = await prepare(cfg, job, tenant, job.mode !== "eas-cloud", images);
    buffer += `[builder] mode=${job.mode} profile=${job.profile} minSdk=${tenant.buildProperties.android.minSdkVersion} targetSdk=${tenant.buildProperties.android.targetSdkVersion}\n`;

    const result = await MODES[job.mode]({ cfg, job, dir, token, io });
    const usesGoogle = Boolean((job.schema_snapshot as { app?: { auth?: { google?: { enabled?: boolean } } } })?.app?.auth?.google?.enabled);
    const signed = result.artifactPath ?? (usesGoogle && result.artifactUrl && dir ? await fetchArtifact(result.artifactUrl, dir).catch(() => null) : null);
    if (signed) {
      const sha1 = await signingSha1(signed);
      if (sha1) {
        buffer += `\n[builder] Signing certificate SHA-1: ${sha1}\n[builder] Add it to the Android OAuth client in Google Cloud if the app uses Google sign-in.\n`;
        await q.setSigningSha1(db, job.id, sha1).catch(() => undefined);
      }
    }
    await flush();
    await q.finish(db, job.id, { status: "done", ...result });
  } catch (e) {
    const err = e instanceof RunError ? e : new RunError("BUILD_FAILED", String((e as Error).message));
    buffer += `\n[builder] ${err.code}: ${err.message}\n`;
    await flush();
    if (err.code !== "CANCELED") await q.finish(db, job.id, { status: "failed", errorCode: err.code });
  } finally {
    clearInterval(timer);
    if (dir) await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}
