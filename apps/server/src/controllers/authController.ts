import type { FastifyReply, FastifyRequest } from "fastify";
import { hashPassword, verifyPassword } from "@builder/core";
import { Credentials } from "@builder/models";
import type { Ctx } from "../app";
import { fail, parse } from "../lib/http";
import { userModel } from "../models/userModel";
import { userView } from "../views/present";

export const authController = ({ db }: Ctx) => {
  const users = userModel(db);
  const token = (reply: FastifyReply, u: { id: string; role: string }) =>
    reply.jwtSign({ sub: u.id, role: u.role });

  return {
    async status() {
      return { needsSetup: (await users.count()) === 0 };
    },

    async setup(req: FastifyRequest, reply: FastifyReply) {
      const body = parse(Credentials, req.body, reply);
      if (!body) return;
      const user = await users.createFirstAdmin(body.email, await hashPassword(body.password));
      if (!user) return fail(reply, 409, "SETUP_DONE");
      return { token: await token(reply, user), user: userView(user) };
    },

    async login(req: FastifyRequest, reply: FastifyReply) {
      const body = parse(Credentials, req.body, reply);
      if (!body) return;
      const user = await users.byEmail(body.email);
      const ok = user ? await verifyPassword(body.password, user.password_hash) : false;
      if (!user || !ok) return fail(reply, 401, "UNAUTHORIZED");
      return { token: await token(reply, user), user: userView(user) };
    },

    async me(req: FastifyRequest, reply: FastifyReply) {
      const user = await users.byId(req.user.sub);
      if (!user) return fail(reply, 401, "UNAUTHORIZED");
      return { user: userView(user) };
    },
  };
};
