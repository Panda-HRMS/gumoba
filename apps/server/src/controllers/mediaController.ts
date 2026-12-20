import type { FastifyReply, FastifyRequest } from "fastify";
import { MEDIA_TYPES, mediaKindOf, type MediaView } from "@builder/models";
import type { Ctx } from "../app";
import { fail } from "../lib/http";
import { mediaModel, type MediaRow } from "../models/mediaModel";
import { projectModel } from "../models/projectModel";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const mediaView = (m: MediaRow): MediaView => ({
  id: m.id,
  name: m.name,
  mime: m.mime,
  kind: mediaKindOf(m.mime) ?? "image",
  size: Number(m.size),
  createdAt: m.created_at.toISOString(),
  url: `/api/public/media/${m.id}`,
});

/** A safe file name from the X-File-Name header (sent URL-encoded by the panel). */
function cleanName(raw: unknown, fallback: string): string {
  let name = fallback;
  try {
    if (typeof raw === "string" && raw) name = decodeURIComponent(raw);
  } catch {
    /* keep the fallback */
  }
  return name.replace(/[\u0000-\u001f/\\]/g, "").slice(0, 120) || fallback;
}

export const mediaController = ({ db }: Ctx) => {
  const media = mediaModel(db);
  const projects = projectModel(db);
  return {
    async list(req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
      if (!(await projects.byId(req.params.id))) return fail(reply, 404, "NOT_FOUND");
      return { media: (await media.list(req.params.id)).map(mediaView) };
    },

    async upload(req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
      if (!(await projects.byId(req.params.id))) return fail(reply, 404, "NOT_FOUND");
      const mime = String(req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
      const kind = mediaKindOf(mime);
      const body = req.body;
      if (!kind || !Buffer.isBuffer(body)) {
        return fail(reply, 415, "UNSUPPORTED_MEDIA_TYPE", [{ path: "file", message: "Send a picture (PNG, JPEG, WebP, GIF), a video (MP4, WebM) or a sound (MP3, M4A, AAC, WAV, OGG)" }]);
      }
      const max = MEDIA_TYPES[kind].maxBytes;
      if (body.length > max) return fail(reply, 413, "PAYLOAD_TOO_LARGE", [{ path: "file", message: `A ${kind} can be at most ${Math.round(max / 1024 / 1024)} MB` }]);
      if (!body.length) return fail(reply, 400, "VALIDATION", [{ path: "file", message: "The file is empty" }]);
      const row = await media.add(req.params.id, cleanName(req.headers["x-file-name"], `${kind}-${Date.now()}`), mime, body);
      return reply.code(201).send({ media: mediaView(row) });
    },

    async remove(req: FastifyRequest<{ Params: { id: string; mediaId: string } }>, reply: FastifyReply) {
      if (!UUID.test(req.params.mediaId)) return fail(reply, 404, "NOT_FOUND");
      if (!(await media.remove(req.params.id, req.params.mediaId))) return fail(reply, 404, "NOT_FOUND");
      return reply.code(204).send();
    },

    /**
     * Public, for installed apps and the builder preview. The id is random and the content never
     * changes (a new upload gets a new id), so phones may keep it for good. Supports Range, which
     * video and audio players need to seek and start quickly.
     */
    async serve(req: FastifyRequest<{ Params: { mediaId: string } }>, reply: FastifyReply) {
      if (!UUID.test(req.params.mediaId)) return fail(reply, 404, "NOT_FOUND");
      const m = await media.meta(req.params.mediaId);
      if (!m) return fail(reply, 404, "NOT_FOUND");
      const total = Number(m.size);
      reply
        .header("Content-Type", m.mime)
        .header("Accept-Ranges", "bytes")
        .header("Cache-Control", "public, max-age=31536000, immutable")
        .header("ETag", `"${m.id}"`)
        .header("X-Content-Type-Options", "nosniff")
        .header("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(m.name)}`);
      if (req.headers["if-none-match"] === `"${m.id}"`) return reply.code(304).send();
      const range = String(req.headers.range ?? "").match(/^bytes=(\d*)-(\d*)$/);
      if (range && (range[1] || range[2])) {
        let start = range[1] ? Number(range[1]) : Math.max(0, total - Number(range[2]));
        let end = range[1] && range[2] ? Number(range[2]) : total - 1;
        end = Math.min(end, total - 1);
        if (start > end || start >= total) return reply.code(416).header("Content-Range", `bytes */${total}`).send();
        // Hand out at most 4 MB per request, so a long video doesn't fill the server's memory.
        end = Math.min(end, start + 4 * 1024 * 1024 - 1);
        const part = await media.slice(m.id, start, end - start + 1);
        if (!part) return fail(reply, 404, "NOT_FOUND");
        return reply.code(206).header("Content-Range", `bytes ${start}-${end}/${total}`).header("Content-Length", part.length).send(part);
      }
      const all = await media.slice(m.id, 0, total);
      if (!all) return fail(reply, 404, "NOT_FOUND");
      return reply.header("Content-Length", all.length).send(all);
    },
  };
};
