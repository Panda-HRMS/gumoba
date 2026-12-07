import type { FastifyReply, FastifyRequest } from "fastify";
import { fail } from "../lib/http";

export type JwtUser = { sub: string; role: string; dl?: string };

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: JwtUser;
    user: JwtUser;
  }
}

export async function requireAuth(req: FastifyRequest, reply: FastifyReply) {
  try {
    await req.jwtVerify();
  } catch {
    return fail(reply, 401, "UNAUTHORIZED");
  }
  if (req.user.dl) return fail(reply, 401, "UNAUTHORIZED");
}

export async function requireEditor(req: FastifyRequest, reply: FastifyReply) {
  await requireAuth(req, reply);
  if (reply.sent) return;
  if (req.user.role === "viewer") return fail(reply, 403, "FORBIDDEN");
}

export async function requireAdmin(req: FastifyRequest, reply: FastifyReply) {
  await requireAuth(req, reply);
  if (reply.sent) return;
  if (req.user.role !== "admin") return fail(reply, 403, "FORBIDDEN");
}
