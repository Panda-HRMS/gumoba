import type { FastifyReply } from "fastify";
import type { ZodType } from "zod";
import { ERROR_CODES, type ErrorCode } from "@builder/models";

export function fail(reply: FastifyReply, status: number, code: ErrorCode, details?: unknown) {
  return reply.code(status).send({ error: { code, message: ERROR_CODES[code], details } });
}

export function parse<T>(schema: ZodType<T>, data: unknown, reply: FastifyReply): T | undefined {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  fail(
    reply,
    400,
    "VALIDATION",
    r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
  );
  return undefined;
}
