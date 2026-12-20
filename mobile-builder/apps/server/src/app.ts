import { ERROR_CODES, MEDIA_MIMES } from "@builder/models";
import Fastify from "fastify";
import jwt from "@fastify/jwt";
import type { Config } from "./config";
import type { Db } from "./db/pool";
import type { BuildEvents } from "./lib/events";
import { registerRoutes } from "./routes";

export type Ctx = { db: Db; config: Config; events?: BuildEvents };

export function buildApp(ctx: Ctx) {
  const app = Fastify({ logger: process.env.NODE_ENV !== "test", bodyLimit: 2 * 1024 * 1024 });
  // Images for the app icon and splash arrive as raw bytes.
  // Raw uploads: branding images and the media library. Each route sets its own, smaller limit where it needs one.
  app.addContentTypeParser([...new Set(["image/png", "image/jpeg", "image/webp", ...MEDIA_MIMES])], { parseAs: "buffer", bodyLimit: 41 * 1024 * 1024 }, (_req, body, done) => done(null, body));
  app.register(jwt, { secret: ctx.config.jwtSecret, sign: { expiresIn: "7d" } });
  app.get("/health", async () => ({ ok: true }));
  app.register(registerRoutes(ctx), { prefix: "/api" });
  app.setErrorHandler((err: Error & { statusCode?: number; code?: string }, _req, reply) => {
    // Errors Fastify raises about the request itself (too large, broken JSON, wrong type) are the client's.
    const status = err.statusCode ?? 500;
    if (status === 413) return reply.code(413).send({ error: { code: "PAYLOAD_TOO_LARGE", message: ERROR_CODES.PAYLOAD_TOO_LARGE } });
    if (status === 415) return reply.code(415).send({ error: { code: "UNSUPPORTED_MEDIA_TYPE", message: ERROR_CODES.UNSUPPORTED_MEDIA_TYPE } });
    if (status >= 400 && status < 500) {
      return reply.code(status).send({ error: { code: "BAD_REQUEST", message: err.code === "FST_ERR_CTP_INVALID_JSON_BODY" || err instanceof SyntaxError ? "The body is not valid JSON" : err.message } });
    }
    app.log.error(err);
    reply.code(500).send({ error: { code: "INTERNAL", message: "Something went wrong on the server" } });
  });
  return app;
}
