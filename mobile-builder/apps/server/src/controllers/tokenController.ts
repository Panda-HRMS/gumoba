import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { Ctx } from "../app";
import { fail, parse } from "../lib/http";
import { tokenModel, type TokenRow } from "../models/tokenModel";

const CreateToken = z.object({ name: z.string().trim().min(1).max(60) });

const view = (t: TokenRow) => ({
  id: t.id,
  name: t.name,
  prefix: t.prefix,
  createdAt: t.created_at.toISOString(),
  lastUsedAt: t.last_used_at?.toISOString() ?? null,
});

export const tokenController = ({ db }: Ctx) => {
  const tokens = tokenModel(db);
  return {
    async list() {
      return { tokens: (await tokens.list()).map(view) };
    },
    async create(req: FastifyRequest, reply: FastifyReply) {
      const body = parse(CreateToken, req.body, reply);
      if (!body) return;
      const { row, token } = await tokens.create(body.name, req.user.sub);
      return reply.code(201).send({ token: view(row), secret: token });
    },
    async remove(req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
      if (!(await tokens.remove(req.params.id))) return fail(reply, 404, "NOT_FOUND");
      return reply.code(204).send();
    },
  };
};
