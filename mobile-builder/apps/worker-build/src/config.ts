import { parseKey } from "@builder/core";

export type WorkerConfig = ReturnType<typeof loadConfig>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const need = (k: string) => {
    const v = env[k];
    if (!v) throw new Error(`Env ${k} wajib diisi`);
    return v;
  };
  return {
    databaseUrl: need("DATABASE_URL"),
    secretKey: parseKey(need("SECRET_ENCRYPTION_KEY")),
    publicApiUrl: env.PUBLIC_API_URL ?? "http://localhost:4000",
    templateDir: env.TEMPLATE_DIR ?? "/app/apps/runtime-app",
    workDir: env.WORK_DIR ?? "/tmp/builds",
    artifactDir: env.ARTIFACT_DIR ?? "/data/artifacts",
    pollMs: Number(env.POLL_MS ?? 3000),
    timeoutMs: Number(env.BUILD_TIMEOUT_MS ?? 45 * 60_000),
    gradleMemory: env.GRADLE_MEMORY ?? "3g",
  };
}
