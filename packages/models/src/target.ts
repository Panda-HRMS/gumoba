import { z } from "zod";

export const DeviceType = z.enum(["phone", "tablet", "both"]);
export const Orientation = z.enum(["default", "portrait", "landscape"]);

export const TABLET_BREAKPOINT_DP = 600;

export const ANDROID_VERSIONS = [
  { api: 24, version: "7.0", name: "Nougat" },
  { api: 25, version: "7.1", name: "Nougat" },
  { api: 26, version: "8.0", name: "Oreo" },
  { api: 27, version: "8.1", name: "Oreo" },
  { api: 28, version: "9", name: "Pie" },
  { api: 29, version: "10", name: "Q" },
  { api: 30, version: "11", name: "R" },
  { api: 31, version: "12", name: "S" },
  { api: 32, version: "12L", name: "Sv2" },
  { api: 33, version: "13", name: "Tiramisu" },
  { api: 34, version: "14", name: "Upside Down Cake" },
  { api: 35, version: "15", name: "Vanilla Ice Cream" },
  { api: 36, version: "16", name: "Baklava" },
  { api: 37, version: "17", name: "" },
] as const;

export type SdkInfo = {
  rn: string;
  react: string;
  minAndroidApi: number;
  compileSdk: number;
  targetSdk: number;
  node: string;
  released: string;
};

export const EXPO_SDKS: Record<"58", SdkInfo> = {
  "58": {
    rn: "0.88",
    react: "19.3.0",
    minAndroidApi: 24,
    compileSdk: 37,
    targetSdk: 36,
    node: "^22.13 || ^24.3 || >=26",
    released: "2026-10-15",
  },
};

export type ExpoSdkId = keyof typeof EXPO_SDKS;
export const EXPO_SDK_IDS = Object.keys(EXPO_SDKS) as [ExpoSdkId, ...ExpoSdkId[]];
export const DEFAULT_SDK: ExpoSdkId = "58";

export const PLAY_MIN_TARGET_SDK = 36;

const MAX_API = ANDROID_VERSIONS[ANDROID_VERSIONS.length - 1].api;

export const TargetConfig = z
  .strictObject({
    deviceType: DeviceType.default("both"),
    orientation: Orientation.default("default"),
    expoSdk: z.enum(EXPO_SDK_IDS).default(DEFAULT_SDK),
    android: z
      .strictObject({
        minSdk: z.number().int().default(24),
        targetSdk: z.number().int().default(36),
        compileSdk: z.number().int().default(37),
      })
      .default({ minSdk: 24, targetSdk: 36, compileSdk: 37 }),
  })
  .superRefine((t, ctx) => {
    const sdk = EXPO_SDKS[t.expoSdk];
    const { minSdk, targetSdk, compileSdk } = t.android;
    const bad = (field: string, message: string) =>
      ctx.addIssue({ code: "custom", path: ["android", field], message });

    if (minSdk < sdk.minAndroidApi) bad("minSdk", `Expo SDK ${t.expoSdk} needs API ${sdk.minAndroidApi} or higher`);
    if (minSdk > targetSdk) bad("targetSdk", "targetSdk cannot be lower than minSdk");
    if (targetSdk > compileSdk) bad("compileSdk", "compileSdk cannot be lower than targetSdk");
    if (compileSdk < sdk.compileSdk) bad("compileSdk", `Expo SDK ${t.expoSdk} needs compileSdk ${sdk.compileSdk} or higher`);
    if (compileSdk > MAX_API) bad("compileSdk", `API ${compileSdk} is unknown (highest is ${MAX_API})`);
  });

export type DeviceType = z.infer<typeof DeviceType>;
export type Orientation = z.infer<typeof Orientation>;
export type TargetConfig = z.infer<typeof TargetConfig>;

export function defaultTarget(sdk: ExpoSdkId = DEFAULT_SDK): TargetConfig {
  const info = EXPO_SDKS[sdk];
  return TargetConfig.parse({
    expoSdk: sdk,
    android: { minSdk: info.minAndroidApi, targetSdk: info.targetSdk, compileSdk: info.compileSdk },
  });
}

export function targetWarnings(t: TargetConfig): string[] {
  const sdk = EXPO_SDKS[t.expoSdk];
  const out: string[] = [];
  if (t.android.targetSdk < PLAY_MIN_TARGET_SDK) {
    out.push(`targetSdk ${t.android.targetSdk} is below the Google Play minimum (API ${PLAY_MIN_TARGET_SDK}). Play will reject the upload.`);
  } else if (t.android.targetSdk < sdk.targetSdk) {
    out.push(`targetSdk ${t.android.targetSdk} is below the Expo SDK ${t.expoSdk} default (${sdk.targetSdk}).`);
  }
  if (t.deviceType === "tablet" && t.orientation === "portrait") {
    out.push("Tablets locked to portrait are unusual. Consider letting the device decide.");
  }
  return out;
}

export function androidLabel(api: number): string {
  const v = ANDROID_VERSIONS.find((a) => a.api === api);
  return v ? `Android ${v.version} (API ${api})` : `API ${api}`;
}

export function resolveOrientation(t: TargetConfig): "default" | "portrait" | "landscape" {
  if (t.orientation !== "default") return t.orientation;
  return t.deviceType === "phone" ? "portrait" : "default";
}

export function toBuildProperties(t: TargetConfig) {
  return {
    android: {
      minSdkVersion: t.android.minSdk,
      targetSdkVersion: t.android.targetSdk,
      compileSdkVersion: t.android.compileSdk,
    },
  };
}
