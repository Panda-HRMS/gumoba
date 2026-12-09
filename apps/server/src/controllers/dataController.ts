import { timingSafeEqual } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { ErrorCode } from "@builder/models";
import type { Ctx } from "../app";
import { fail } from "../lib/http";
import { cleanRecord, MAX_RECORDS, parseListQuery, seedValue, type FieldDef, type FieldType } from "../lib/records";
import { projectModel, type ProjectRow } from "../models/projectModel";
import { recordModel, recordView } from "../models/recordModel";

type Source = { id: string; provider: string; fields?: FieldDef[]; seed?: Record<string, unknown>[] };
type PublicParams = { slug: string; collection: string; id?: string };
type AdminParams = { id: string; collection?: string; rid?: string };

const serverSources = (schema: unknown): Source[] =>
  (((schema as { dataSources?: Source[] })?.dataSources ?? []) as Source[]).filter((d) => d?.provider === "server");

const sameKey = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const dataController = (ctx: Ctx) => {
  const { db } = ctx;
  const projects = projectModel(db);
  const records = recordModel(db);

  /** Finds the app and the table, and checks the key. Sends the error itself when something is wrong. */
  async function resolve(req: FastifyRequest<{ Params: PublicParams }>, reply: FastifyReply): Promise<{ project: ProjectRow; source: Source } | undefined> {
    const project = await projects.bySlug(req.params.slug);
    if (!project) {
      fail(reply, 404, "NOT_FOUND", [{ path: "app", message: `No app with the slug ${req.params.slug}` }]);
      return;
    }
    const sent = String(req.headers["x-api-key"] ?? "");
    const key = project.data_key ?? (await records.dataKey(project.id));
    if (!sent || !sameKey(sent, key)) {
      fail(reply, 401, "DATA_KEY_INVALID");
      return;
    }
    const source = serverSources(project.schema).find((s) => s.id === req.params.collection);
    if (!source) {
      fail(reply, 404, "COLLECTION_NOT_FOUND", [{ path: "collection", message: `Add a data source called ${req.params.collection} stored on the server` }]);
      return;
    }
    return { project, source };
  }

  const isJson = (req: FastifyRequest) => String(req.headers["content-type"] ?? "").toLowerCase().startsWith("application/json");
  const bad = (reply: FastifyReply, status: number, code: ErrorCode, details?: unknown) => fail(reply, status, code, details);

  function checked(req: FastifyRequest, reply: FastifyReply, source: Source, partial: boolean) {
    if (!isJson(req)) return void bad(reply, 415, "UNSUPPORTED_MEDIA_TYPE");
    const r = cleanRecord(req.body, source.fields ?? [], partial);
    if (!r.ok) return void ("notObject" in r ? bad(reply, 400, "BODY_NOT_OBJECT") : bad(reply, 422, "FIELD_INVALID", r.issues));
    return r.data;
  }

  const types = (s: Source) => new Map<string, FieldType>((s.fields ?? []).map((f) => [f.name, f.type]));

  return {
    // ---- Public API, used by installed apps and any other client with the key ----

    async list(req: FastifyRequest<{ Params: PublicParams; Querystring: Record<string, unknown> }>, reply: FastifyReply) {
      const r = await resolve(req, reply);
      if (!r) return;
      const q = parseListQuery(req.query ?? {});
      if (Array.isArray(q)) return bad(reply, 400, "VALIDATION", q);
      const { rows, total } = await records.list(r.project.id, r.source.id, q, types(r.source));
      return reply.header("X-Total-Count", String(total)).send(rows.map(recordView));
    },

    async get(req: FastifyRequest<{ Params: PublicParams }>, reply: FastifyReply) {
      const r = await resolve(req, reply);
      if (!r) return;
      const row = await records.get(r.project.id, r.source.id, req.params.id!);
      if (!row) return bad(reply, 404, "RECORD_NOT_FOUND");
      return recordView(row);
    },

    async create(req: FastifyRequest<{ Params: PublicParams }>, reply: FastifyReply) {
      const r = await resolve(req, reply);
      if (!r) return;
      const data = checked(req, reply, r.source, false);
      if (!data) return;
      if ((await records.count(r.project.id, r.source.id)) >= MAX_RECORDS) return bad(reply, 409, "COLLECTION_FULL");
      const row = await records.create(r.project.id, r.source.id, data);
      return reply.code(201).header("Location", `${req.url.split("?")[0]}/${row.id}`).send(recordView(row));
    },

    async replace(req: FastifyRequest<{ Params: PublicParams }>, reply: FastifyReply) {
      const r = await resolve(req, reply);
      if (!r) return;
      const data = checked(req, reply, r.source, false);
      if (!data) return;
      const row = await records.update(r.project.id, r.source.id, req.params.id!, data, false);
      if (!row) return bad(reply, 404, "RECORD_NOT_FOUND");
      return recordView(row);
    },

    async patch(req: FastifyRequest<{ Params: PublicParams }>, reply: FastifyReply) {
      const r = await resolve(req, reply);
      if (!r) return;
      const data = checked(req, reply, r.source, true);
      if (!data) return;
      const row = await records.update(r.project.id, r.source.id, req.params.id!, data, true);
      if (!row) return bad(reply, 404, "RECORD_NOT_FOUND");
      return recordView(row);
    },

    async remove(req: FastifyRequest<{ Params: PublicParams }>, reply: FastifyReply) {
      const r = await resolve(req, reply);
      if (!r) return;
      if (!(await records.remove(r.project.id, r.source.id, req.params.id!))) return bad(reply, 404, "RECORD_NOT_FOUND");
      return reply.code(204).send();
    },

    // ---- Panel (signed-in users) ----

    async overview(req: FastifyRequest<{ Params: AdminParams }>, reply: FastifyReply) {
      const project = await projects.byId(req.params.id);
      if (!project) return fail(reply, 404, "NOT_FOUND");
      const key = await records.dataKey(project.id);
      const counts = await records.counts(project.id);
      return {
        basePath: `/api/data/${project.slug}`,
        publicApiUrl: ctx.config.publicApiUrl,
        key,
        tables: serverSources(project.schema).map((s) => ({
          name: s.id,
          fields: s.fields ?? [],
          count: counts.get(s.id)?.count ?? 0,
          updatedAt: counts.get(s.id)?.updatedAt?.toISOString() ?? null,
        })),
      };
    },

    async rotateKey(req: FastifyRequest<{ Params: AdminParams }>, reply: FastifyReply) {
      if (!(await projects.byId(req.params.id))) return fail(reply, 404, "NOT_FOUND");
      return { key: await records.dataKey(req.params.id, true) };
    },

    async adminList(req: FastifyRequest<{ Params: AdminParams; Querystring: Record<string, unknown> }>, reply: FastifyReply) {
      const project = await projects.byId(req.params.id);
      if (!project) return fail(reply, 404, "NOT_FOUND");
      const source = serverSources(project.schema).find((s) => s.id === req.params.collection);
      const q = parseListQuery({ limit: req.query?.limit ?? 100, offset: req.query?.offset ?? 0 });
      if (Array.isArray(q)) return fail(reply, 400, "VALIDATION", q);
      const { rows, total } = await records.list(project.id, req.params.collection!, q, source ? types(source) : new Map());
      return { total, records: rows.map(recordView) };
    },

    async adminRemove(req: FastifyRequest<{ Params: AdminParams }>, reply: FastifyReply) {
      if (!(await records.remove(req.params.id, req.params.collection!, req.params.rid!))) return fail(reply, 404, "RECORD_NOT_FOUND");
      return reply.code(204).send();
    },

    async adminClear(req: FastifyRequest<{ Params: AdminParams }>) {
      return { deleted: await records.clear(req.params.id, req.params.collection!) };
    },

    /** Fills empty server tables with the design's sample rows. Runs on publish. */
    async seed(project: ProjectRow): Promise<Record<string, number>> {
      const added: Record<string, number> = {};
      for (const s of serverSources(project.schema)) {
        if (!s.seed?.length || (await records.count(project.id, s.id)) > 0) continue;
        for (const row of s.seed) {
          const data = Object.fromEntries(Object.entries(row).map(([k, v]) => [k, seedValue(v)]));
          const c = cleanRecord(data, s.fields ?? [], false);
          if (c.ok) await records.create(project.id, s.id, c.data);
        }
        added[s.id] = s.seed.length;
      }
      return added;
    },
  };
};
