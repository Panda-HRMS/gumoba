import { execFile } from "node:child_process";
import { createWriteStream } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { SDK_HOME } from "./sdk";

const exec = promisify(execFile);

/** "5e8f16062ea3" or "5E:8F:16:06:2E:A3" → "5E:8F:16:06:2E:A3". */
export function formatSha1(raw: string): string | null {
  const hex = raw.replace(/[^0-9a-f]/gi, "").toUpperCase();
  return hex.length === 40 ? hex.match(/../g)!.join(":") : null;
}

/** Pulls the first SHA-1 out of apksigner or keytool output. */
export function parseSha1(output: string): string | null {
  const m = /SHA-?1(?: digest)?:\s*([0-9A-Fa-f:]{40,59})/.exec(output);
  return m ? formatSha1(m[1]) : null;
}

function apksigner(): string | null {
  const dir = join(SDK_HOME, "build-tools");
  if (!existsSync(dir)) return null;
  const versions = readdirSync(dir).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  for (const v of versions) {
    const bin = join(dir, v, "apksigner");
    if (existsSync(bin)) return bin;
  }
  return null;
}

/**
 * The SHA-1 of the certificate that signed an APK or AAB. Google sign-in needs it in the
 * Android OAuth client. APKs for Android 7+ are often signed with v2 only, which keytool
 * can't read, so apksigner is tried first.
 */
export async function signingSha1(file: string): Promise<string | null> {
  try {
    if (file.endsWith(".apk")) {
      const bin = apksigner();
      if (bin) {
        const { stdout } = await exec(bin, ["verify", "--print-certs", file], { timeout: 60_000 });
        const sha = parseSha1(stdout);
        if (sha) return sha;
      }
    }
    const { stdout } = await exec("keytool", ["-printcert", "-jarfile", file], { timeout: 60_000 });
    return parseSha1(stdout);
  } catch {
    return null;
  }
}

/** Downloads an EAS Cloud artifact into the build folder so its SHA-1 can be read. */
export async function fetchArtifact(url: string, dir: string): Promise<string | null> {
  const res = await fetch(url, { signal: AbortSignal.timeout(10 * 60_000) });
  if (!res.ok || !res.body) return null;
  const file = join(dir, url.split("?")[0].endsWith(".aab") ? "cloud.aab" : "cloud.apk");
  await pipeline(Readable.fromWeb(res.body as never), createWriteStream(file));
  return file;
}
