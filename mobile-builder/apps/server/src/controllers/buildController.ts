import { createReadStream, existsSync, statSync } from "node:fs";
import type { FastifyReply, FastifyRequest } from "fastify";
import { CreateBuildInput, TargetConfig } from "@builder/models";
import { validateSchema } from "@builder/schema";
import type { Ctx } from "../app";
import { fail, parse } from "../lib/http";
import { buildModel, type BuildRow } from "../models/buildModel";
import { projectModel } from "../models/projectModel";
import { buildView } from "../views/present";
import { openSse } from "../lib/sse";
import type { LogEvent, StatusEvent } from "../lib/events";

type IdParams = { id: string };

const FINAL = new Set(["done", "failed", "canceled"]);

function withSize(b: BuildRow) {
  let artifactSize: number | null = null;
  try {
    if (b.artifact_path && existsSync(b.artifact_path)) artifactSize = statSync(b.artifact_path).size;
  } catch {}
  return { ...buildView(b), artifactSize };
}

export function artifactName(row: { id: string; slug: string; created_at: Date; artifact_path: string | null }) {
  const ext = row.artifact_path?.endsWith(".aab") ? "aab" : "apk";
  const d = row.created_at.toISOString().slice(0, 10).replace(/-/g, "");
  return `${row.slug}-${d}-${row.id.slice(0, 8)}.${ext}`;
}

export const buildController = ({ db, config, events }: Ctx) => {
  const builds = buildModel(db);
  const projects = projectModel(db);

  return {
    async list(req: FastifyRequest<{ Params: IdParams }>) {
      return { builds: (await builds.listByProject(req.params.id)).map(withSize) };
    },

    async create(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
      const body = parse(CreateBuildInput, req.body ?? {}, reply);
      if (!body) return;
      if (body.platform === "ios" && !config.iosEnabled) return fail(reply, 400, "IOS_NOT_ENABLED");

      const project = await projects.byId(req.params.id);
      if (!project) return fail(reply, 404, "NOT_FOUND");
      const v = validateSchema(project.schema);
      if (!v.ok) return fail(reply, 422, "SCHEMA_INVALID", v.issues);

      const target = TargetConfig.parse(project.target);
      if (!(config.availableSdks as string[]).includes(target.expoSdk)) return fail(reply, 400, "EXPO_SDK_UNSUPPORTED");

      const row = await builds.create({ projectId: project.id, ...body, target, schema: v.schema });
      return reply.code(201).send({ build: buildView(row) });
    },

    async get(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
      const row = await builds.byId(req.params.id);
      if (!row) return fail(reply, 404, "NOT_FOUND");
      return { build: buildView(row) };
    },

    async log(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
      const row = await builds.byId(req.params.id);
      if (!row) return fail(reply, 404, "NOT_FOUND");
      return reply.type("text/plain; charset=utf-8").send(row.log);
    },

    async logStream(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
      if (!events) return fail(reply, 503, "NOT_FOUND");
      const id = req.params.id;
      const queued: LogEvent[] = [];
      let seq = -1;
      let sse: ReturnType<typeof openSse> | undefined;
      const onLog = (e: LogEvent) => {
        if (seq < 0) return void queued.push(e);
        if (e.end <= seq) return;
        seq = e.end;
        sse?.send("log", { chunk: e.chunk });
      };
      const onStatus = (e: StatusEvent) => {
        sse?.send("status", { status: e.status, errorCode: e.errorCode });
        if (FINAL.has(e.status)) setTimeout(() => sse?.close(), 1500);
      };
      events.on(`log:${id}`, onLog);
      events.on(`status:${id}`, onStatus);
      const snap = await builds.logSnapshot(id).catch(() => undefined);
      if (!snap) {
        events.off(`log:${id}`, onLog);
        events.off(`status:${id}`, onStatus);
        return fail(reply, 404, "NOT_FOUND");
      }
      sse = openSse(req, reply, () => {
        events.off(`log:${id}`, onLog);
        events.off(`status:${id}`, onStatus);
      });
      seq = Number(snap.seq);
      sse.send("snapshot", { log: snap.log, status: snap.status, errorCode: snap.error_code });
      for (const e of queued) onLog(e);
      if (FINAL.has(snap.status)) setTimeout(() => sse?.close(), 500);
    },

    async projectStream(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
      if (!events) return fail(reply, 503, "NOT_FOUND");
      const key = `project:${req.params.id}`;
      const onStatus = (e: StatusEvent) => sse.send("status", e);
      const sse = openSse(req, reply, () => events.off(key, onStatus));
      events.on(key, onStatus);
      sse.send("ready", {});
    },

    async cancel(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
      if (!(await builds.cancel(req.params.id))) return fail(reply, 404, "NOT_FOUND");
      return { ok: true };
    },

    async downloadLink(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
      const row = await builds.artifact(req.params.id);
      if (!row || (!row.artifact_url && !row.artifact_path)) return fail(reply, 404, "NOT_FOUND");
      if (row.artifact_url) return { url: row.artifact_url, external: true };
      const t = await reply.jwtSign({ sub: req.user.sub, role: req.user.role, dl: row.id }, { expiresIn: "5m" });
      return { url: `/api/builds/${row.id}/download?t=${encodeURIComponent(t)}`, external: false, filename: artifactName(row) };
    },

    async download(req: FastifyRequest<{ Params: IdParams; Querystring: { t?: string } }>, reply: FastifyReply) {
      const t = req.query.t;
      try {
        if (t) {
          const claims = req.server.jwt.verify<{ dl?: string }>(t);
          if (!claims.dl) return fail(reply, 401, "UNAUTHORIZED");
          if (claims.dl !== req.params.id) return fail(reply, 403, "FORBIDDEN");
        } else {
          await req.jwtVerify();
          if (req.user.dl) return fail(reply, 401, "UNAUTHORIZED");
        }
      } catch {
        return fail(reply, 401, "UNAUTHORIZED");
      }
      const row = await builds.artifact(req.params.id);
      if (!row) return fail(reply, 404, "NOT_FOUND");
      if (row.artifact_url) return reply.redirect(row.artifact_url);
      if (!row.artifact_path || !existsSync(row.artifact_path)) return fail(reply, 404, "NOT_FOUND");
      const name = artifactName(row);
      const stat = statSync(row.artifact_path);
      const size = stat.size;
      const etag = `"${size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
      reply
        .header("Content-Disposition", `attachment; filename="${name}"; filename*=UTF-8''${encodeURIComponent(name)}`)
        .header("Accept-Ranges", "bytes")
        .header("ETag", etag)
        .header("Last-Modified", stat.mtime.toUTCString())
        .header("Cache-Control", "private, no-transform")
        .type(name.endsWith(".aab") ? "application/octet-stream" : "application/vnd.android.package-archive");

      // Resume support: a browser that lost the connection asks for the rest with a Range header.
      const range = parseRange(req.headers.range, size);
      const ifRange = req.headers["if-range"];
      const sameFile = !ifRange || ifRange === etag || ifRange === stat.mtime.toUTCString();
      if (range === "invalid") {
        return reply.code(416).header("Content-Range", `bytes */${size}`).send();
      }
      if (range && sameFile) {
        return reply
          .code(206)
          .header("Content-Range", `bytes ${range.start}-${range.end}/${size}`)
          .header("Content-Length", String(range.end - range.start + 1))
          .send(createReadStream(row.artifact_path, { start: range.start, end: range.end }));
      }
      return reply.header("Content-Length", String(size)).send(createReadStream(row.artifact_path));
    },
  };
};

/** Parses a single "bytes=" range. Multi-range requests get the whole file. */
export function parseRange(header: string | undefined, size: number): { start: number; end: number } | "invalid" | undefined {
  if (!header) return undefined;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (!m[1] && !m[2])) return undefined;
  let start: number;
  let end: number;
  if (!m[1]) {
    const suffix = Number(m[2]);
    if (suffix === 0) return "invalid";
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  }
  if (start >= size || start > end) return "invalid";
  return { start, end };
}
