import type { FastifyReply, FastifyRequest } from "fastify";
import {
  CreateProjectInput,
  TargetConfig,
  UpdateProjectInput,
  defaultPackage,
  defaultTarget,
  slugFromName,
  targetWarnings,
} from "@builder/models";
import { blankSchema, permissionsFor, validateSchema } from "@builder/schema";
import type { Ctx } from "../app";
import { fail, parse } from "../lib/http";
import { dataController } from "./dataController";
import { projectModel, type ProjectPatch } from "../models/projectModel";
import { projectSummary, projectView } from "../views/present";

type IdParams = { id: string };

export const projectController = (ctx: Ctx) => {
  const { db, config } = ctx;
  const projects = projectModel(db);
  const sdkAllowed = (id: string) => (config.availableSdks as string[]).includes(id);

  return {
    async list() {
      return { projects: (await projects.list()).map(projectSummary) };
    },

    async create(req: FastifyRequest, reply: FastifyReply) {
      const body = parse(CreateProjectInput, req.body, reply);
      if (!body) return;
      const target = body.target ?? defaultTarget(config.availableSdks[0]);
      if (!sdkAllowed(target.expoSdk)) return fail(reply, 400, "EXPO_SDK_UNSUPPORTED");

      const base = body.slug ?? slugFromName(body.name);
      let slug = base;
      for (let i = 2; await projects.bySlug(slug); i++) slug = `${base}-${i}`;

      const row = await projects.create({
        slug,
        name: body.name,
        androidPackage: body.androidPackage ?? defaultPackage(slug),
        target,
        schema: blankSchema(body.name),
      });
      return reply.code(201).send({ project: projectView(row) });
    },

    async get(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
      const row = await projects.byId(req.params.id);
      if (!row) return fail(reply, 404, "NOT_FOUND");
      const target = TargetConfig.parse(row.target);
      return { project: projectView(row), warnings: targetWarnings(target) };
    },

    async update(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
      const body = parse(UpdateProjectInput, req.body, reply);
      if (!body) return;
      if (body.target && !sdkAllowed(body.target.expoSdk)) return fail(reply, 400, "EXPO_SDK_UNSUPPORTED");
      if (body.schema !== undefined) {
        const v = validateSchema(body.schema);
        if (!v.ok) return fail(reply, 422, "SCHEMA_INVALID", v.issues);
      }
      const patch: ProjectPatch = {
        name: body.name,
        android_package: body.androidPackage,
        eas_project_id: body.easProjectId,
        target: body.target,
        schema: body.schema,
        branding: body.branding,
      };
      const row = await projects.update(req.params.id, patch);
      if (!row) return fail(reply, 404, "NOT_FOUND");
      return { project: projectView(row), warnings: targetWarnings(TargetConfig.parse(row.target)) };
    },

    async remove(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
      if (!(await projects.remove(req.params.id))) return fail(reply, 404, "NOT_FOUND");
      return reply.code(204).send();
    },

    async publish(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
      const row = await projects.byId(req.params.id);
      if (!row) return fail(reply, 404, "NOT_FOUND");
      const v = validateSchema(row.schema);
      if (!v.ok) return fail(reply, 422, "SCHEMA_INVALID", v.issues);
      const done = await projects.publish(row.id);
      const seeded = await dataController(ctx).seed(done!);
      return { project: projectView(done!), seeded };
    },

    async permissions(req: FastifyRequest<{ Params: IdParams }>, reply: FastifyReply) {
      const row = await projects.byId(req.params.id);
      if (!row) return fail(reply, 404, "NOT_FOUND");
      const v = validateSchema(row.schema);
      if (!v.ok) return fail(reply, 422, "SCHEMA_INVALID", v.issues);
      return permissionsFor(v.schema);
    },

    async runtime(req: FastifyRequest<{ Params: { slug: string } }>, reply: FastifyReply) {
      const row = await projects.bySlug(req.params.slug);
      if (!row?.published_at) return fail(reply, 404, "NOT_PUBLISHED");
      return { version: row.version, name: row.name, target: row.target, schema: row.schema };
    },
  };
};
