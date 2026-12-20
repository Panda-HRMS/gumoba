import { describe, expect, it } from "vitest";
import {
  AndroidPackage,
  TargetConfig,
  androidLabel,
  defaultPackage,
  defaultTarget,
  resolveOrientation,
  slugFromName,
  targetWarnings,
  toBuildProperties,
} from "../src";

describe("target", () => {
  it("default valid untuk SDK 58", () => {
    const t = defaultTarget("58");
    expect(t.android).toEqual({ minSdk: 24, targetSdk: 36, compileSdk: 37 });
    expect(t.deviceType).toBe("both");
  });

  it("minSdk di bawah batas SDK ditolak", () => {
    const r = TargetConfig.safeParse({ android: { minSdk: 23, targetSdk: 36, compileSdk: 36 } });
    expect(r.success).toBe(false);
  });

  it("target di bawah min ditolak", () => {
    const r = TargetConfig.safeParse({ android: { minSdk: 30, targetSdk: 28, compileSdk: 36 } });
    expect(r.success).toBe(false);
  });

  it("compileSdk di bawah target ditolak", () => {
    const r = TargetConfig.safeParse({ android: { minSdk: 24, targetSdk: 37, compileSdk: 36 } });
    expect(r.success).toBe(false);
  });

  it("SDK tidak dikenal ditolak", () => {
    expect(TargetConfig.safeParse({ expoSdk: "10" }).success).toBe(false);
  });

  it("orientasi mengikuti jenis perangkat", () => {
    expect(resolveOrientation(TargetConfig.parse({ deviceType: "phone" }))).toBe("portrait");
    expect(resolveOrientation(TargetConfig.parse({ deviceType: "tablet" }))).toBe("default");
    expect(resolveOrientation(TargetConfig.parse({ deviceType: "phone", orientation: "landscape" }))).toBe("landscape");
  });

  it("build properties dan peringatan", () => {
    const t = TargetConfig.parse({ android: { minSdk: 26, targetSdk: 34, compileSdk: 37 } });
    expect(toBuildProperties(t).android).toEqual({ minSdkVersion: 26, targetSdkVersion: 34, compileSdkVersion: 37 });
    expect(targetWarnings(t)).toHaveLength(1);
    expect(androidLabel(26)).toBe("Android 8.0 (API 26)");
  });
});

describe("project", () => {
  it("validasi package", () => {
    expect(AndroidPackage.safeParse("com.contoh.toko").success).toBe(true);
    expect(AndroidPackage.safeParse("Com.Contoh").success).toBe(false);
    expect(AndroidPackage.safeParse("toko").success).toBe(false);
  });

  it("slug dan package default", () => {
    expect(slugFromName("Toko Kopi Ñandú!")).toBe("toko-kopi-nandu");
    expect(defaultPackage("toko-kopi")).toBe("app.builder.toko_kopi");
    expect(defaultPackage("9toko")).toBe("app.builder.a9toko");
  });
});
