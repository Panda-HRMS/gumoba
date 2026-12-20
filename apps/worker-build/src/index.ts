import pg from "pg";
import { APP_VERSION } from "@builder/models";
import { loadConfig } from "./config";
import { claim, requeueStale } from "./queue";
import { runJob } from "./runner";
import { SDK_HOME, memory, sdkOnVolume, sdkReady, setState, syncSdk } from "./sdk";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const cfg = loadConfig();
  const db = new pg.Pool({ connectionString: cfg.databaseUrl, max: 3 });
  let stop = false;
  for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => (stop = true));

  await requeueStale(db);
  const startedAt = new Date().toISOString();
  const onVolume = await sdkOnVolume();
  const beat = async () =>
    setState(db, "worker.heartbeat", { at: new Date().toISOString(), startedAt, sdkHome: SDK_HOME, sdkOnVolume: onVolume, sdkReady: sdkReady(), node: process.version, version: APP_VERSION, memory: await memory() }).catch(() => undefined);
  const sync = () => syncSdk(db).catch((e) => console.error("[worker] sdk", e));
  await beat();
  await sync();
  const timers = [setInterval(beat, 15_000), setInterval(sync, 4_000)];
  console.log("[worker] ready");
  while (!stop) {
    const job = await claim(db).catch((e) => {
      console.error(e);
      return undefined;
    });
    if (!job) {
      await sleep(cfg.pollMs);
      continue;
    }
    console.log(`[worker] build ${job.id} (${job.mode})`);
    await runJob(db, cfg, job);
  }
  timers.forEach(clearInterval);
  await db.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
