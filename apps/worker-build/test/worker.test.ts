import { describe, expect, it } from "vitest";
import { classify, stripAnsi } from "../src/exec";
import { tenantConfig } from "../src/tenant";
import { blankSchema, type AppSchema } from "@builder/schema";
import { defaultTarget } from "@builder/models";

describe("classify", () => {
  it.each([
    ["SDK location not found", "ANDROID_SDK_MISSING"],
    ["java.lang.OutOfMemoryError: Java heap space", "GRADLE_OUT_OF_MEMORY"],
    ["Authentication failed", "EXPO_TOKEN_INVALID"],
    ["apa saja", "BUILD_FAILED"],
  ])("%s -> %s", (out, code) => expect(classify(out)).toBe(code));
});

describe("tenantConfig", () => {
  const info = { slug: "toko", name: "Toko", android_package: "app.builder.toko", eas_project_id: null };
  const job = (schema: unknown, target = defaultTarget("58")) =>
    ({ id: "1", project_id: "p", platform: "android", profile: "preview", mode: "gradle", target, schema_snapshot: schema }) as never;

  it("memblokir izin yang tidak dipakai", () => {
    const t = tenantConfig(job(blankSchema("Toko")), info, "http://api");
    expect(t.blockedPermissions).toContain("android.permission.CAMERA");
    expect(t.orientation).toBe("default");
    expect(t.supportsTablet).toBe(true);
  });

  it("phone -> portrait dan tanpa tablet", () => {
    const t = tenantConfig(job(blankSchema("Toko"), { ...defaultTarget("58"), deviceType: "phone" }), info, "http://api");
    expect(t.orientation).toBe("portrait");
    expect(t.supportsTablet).toBe(false);
  });

  it("izin kamera tidak diblokir jika ada scanQr", () => {
    const s: AppSchema = blankSchema("Toko");
    s.screens[0].root.children = [{ type: "scanQr" }];
    const t = tenantConfig(job(s), info, "http://api");
    expect(t.blockedPermissions).not.toContain("android.permission.CAMERA");
  });

  it("schema rusak ditolak", () => {
    expect(() => tenantConfig(job({ x: 1 }), info, "http://api")).toThrow("SCHEMA_INVALID");
  });
});

describe("stripAnsi", () => {
  it("removes color codes from Gradle output", () => {
    expect(stripAnsi("\u001b[32m[ExpoRootProject]\u001b[0m minSdk: \u001b[32m26\u001b[0m")).toBe("[ExpoRootProject] minSdk: 26");
  });
});

import { formatSha1, parseSha1 } from "../src/signing";
describe("signing SHA-1", () => {
  it("reads apksigner and keytool output", () => {
    expect(parseSha1("Signer #1 certificate DN: CN=Android Debug\nSigner #1 certificate SHA-256 digest: aa\nSigner #1 certificate SHA-1 digest: 5e8f16062ea3cd2c4a0d547876baa6f38cabf625\n")).toBe(
      "5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25",
    );
    expect(parseSha1("Certificate fingerprints:\n\t SHA1: 5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25\n\t SHA256: ...")).toBe(
      "5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25",
    );
    expect(parseSha1("Not a signed jar file")).toBeNull();
    expect(formatSha1("abc")).toBeNull();
  });
});
