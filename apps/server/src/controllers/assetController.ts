import type { FastifyReply, FastifyRequest } from "fastify";
import { ASSET_KINDS, ASSET_MAX_BYTES, type AssetKind } from "@builder/models";
import type { Ctx } from "../app";
import { fail } from "../lib/http";
import { assetModel } from "../models/assetModel";
import { projectModel } from "../models/projectModel";

type Params = { id: string; kind: string };

/** Reads width and height from a PNG header. */
export function pngSize(buf: Buffer): { width: number; height: number } | null {
  const sig = "89504e470d0a1a0a";
  if (buf.length < 24 || buf.subarray(0, 8).toString("hex") !== sig || buf.subarray(12, 16).toString("ascii") !== "IHDR") return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const isKind = (k: string): k is AssetKind => (ASSET_KINDS as readonly string[]).includes(k);
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

/** What each generated image must look like before a build may use it. */
function checkGenerated(kind: AssetKind, size: { width: number; height: number } | null): string | null {
  if (kind === "logo") return null;
  if (!size) return "Must be a PNG image";
  if ((kind === "icon" || kind === "adaptive") && (size.width !== 1024 || size.height !== 1024)) return "Must be 1024 × 1024 pixels";
  if (kind === "splash" && (size.width > 2048 || size.height > 2048 || size.width < 64)) return "Must be between 64 and 2048 pixels wide";
  return null;
}

export const assetController = ({ db }: Ctx) => {
  const assets = assetModel(db);
  const projects = projectModel(db);
  return {
    async list(req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
      if (!(await projects.byId(req.params.id))) return fail(reply, 404, "NOT_FOUND");
      const rows = await assets.list(req.params.id);
      return {
        assets: rows.map((a) => ({ kind: a.kind, mime: a.mime, width: a.width, height: a.height, size: Number(a.size), updatedAt: a.updated_at.toISOString() })),
      };
    },
    async get(req: FastifyRequest<{ Params: Params }>, reply: FastifyReply) {
      if (!isKind(req.params.kind)) return fail(reply, 404, "NOT_FOUND");
      const a = await assets.get(req.params.id, req.params.kind);
      if (!a) return fail(reply, 404, "NOT_FOUND");
      return reply.type(a.mime).header("Cache-Control", "private, no-cache").header("Last-Modified", a.updated_at.toUTCString()).send(a.data);
    },
    async put(req: FastifyRequest<{ Params: Params }>, reply: FastifyReply) {
      const { id, kind } = req.params;
      if (!isKind(kind)) return fail(reply, 404, "NOT_FOUND");
      if (!(await projects.byId(id))) return fail(reply, 404, "NOT_FOUND");
      const mime = String(req.headers["content-type"] ?? "").split(";")[0].trim();
      const body = req.body;
      if (!IMAGE_TYPES.has(mime) || !Buffer.isBuffer(body)) return fail(reply, 400, "VALIDATION", [{ path: "file", message: "Send a PNG, JPEG or WebP image" }]);
      if (kind !== "logo" && mime !== "image/png") return fail(reply, 400, "VALIDATION", [{ path: "file", message: "Must be a PNG image" }]);
      if (body.length > ASSET_MAX_BYTES) return fail(reply, 413, "VALIDATION", [{ path: "file", message: "The image is larger than 3 MB" }]);
      const size = mime === "image/png" ? pngSize(body) : null;
      const problem = checkGenerated(kind, size);
      if (problem) return fail(reply, 400, "VALIDATION", [{ path: kind, message: problem }]);
      await assets.put(id, kind, mime, body, size?.width ?? null, size?.height ?? null);
      return reply.code(204).send();
    },
    async remove(req: FastifyRequest<{ Params: Params }>, reply: FastifyReply) {
      if (!isKind(req.params.kind)) return fail(reply, 404, "NOT_FOUND");
      await assets.remove(req.params.id, req.params.kind);
      return reply.code(204).send();
    },
  };
};
