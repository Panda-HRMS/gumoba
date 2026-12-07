import { parseKey } from "@builder/core";
import { DEFAULT_SDK, EXPO_SDK_IDS, type ExpoSdkId } from "@builder/models";

export type Config = ReturnType<typeof loadConfig>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const need = (k: string) => {
    const v = env[k];
    if (!v) throw new Error(`Env ${k} wajib diisi`);
    return v;
  };
  const sdks = (env.AVAILABLE_SDKS ?? DEFAULT_SDK)
    .split(",")
    .map((s) => s.trim())
    .filter((s): s is ExpoSdkId => (EXPO_SDK_IDS as string[]).includes(s));

  return {
    port: Number(env.PORT ?? 4000),
    databaseUrl: need("DATABASE_URL"),
    jwtSecret: need("JWT_SECRET"),
    secretKey: parseKey(need("SECRET_ENCRYPTION_KEY")),
    publicUrl: env.PUBLIC_URL ?? "http://localhost:3000",
    publicApiUrl: env.PUBLIC_API_URL ?? "http://localhost:4000",
    artifactDir: env.ARTIFACT_DIR ?? "/data/artifacts",
    availableSdks: sdks.length ? sdks : [DEFAULT_SDK],
    iosEnabled: env.IOS_ENABLED === "true",
  };
}
