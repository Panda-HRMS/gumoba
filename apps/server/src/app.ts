import Fastify from "fastify";
import jwt from "@fastify/jwt";
import type { Config } from "./config";
import type { Db } from "./db/pool";
import type { BuildEvents } from "./lib/events";
import { registerRoutes } from "./routes";

export type Ctx = { db: Db; config: Config; events?: BuildEvents };

export function buildApp(ctx: Ctx) {
  const app = Fastify({ logger: process.env.NODE_ENV !== "test", bodyLimit: 2 * 1024 * 1024 });
  app.register(jwt, { secret: ctx.config.jwtSecret, sign: { expiresIn: "7d" } });
  app.get("/health", async () => ({ ok: true }));
  app.register(registerRoutes(ctx), { prefix: "/api" });
  app.setErrorHandler((err, _req, reply) => {
    app.log.error(err);
    reply.code(500).send({ error: { code: "INTERNAL", message: "Something went wrong on the server" } });
  });
  return app;
}
