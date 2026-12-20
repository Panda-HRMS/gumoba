import { buildApp } from "./app";
import { loadConfig } from "./config";
import { createPool } from "./db/pool";
import { migrate } from "./db/migrations";
import { BuildEvents } from "./lib/events";

async function main() {
  const config = loadConfig();
  const db = createPool(config.databaseUrl);
  await migrate(db);
  const events = new BuildEvents(config.databaseUrl);
  await events.start();
  const app = buildApp({ db, config, events });
  await app.listen({ port: config.port, host: "0.0.0.0" });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
