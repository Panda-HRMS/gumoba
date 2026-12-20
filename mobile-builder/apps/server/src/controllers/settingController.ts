import type { FastifyReply, FastifyRequest } from "fastify";
import { decrypt, encrypt, mask } from "@builder/core";
import { SetSettingInput, SettingKey } from "@builder/models";
import type { Ctx } from "../app";
import { fail, parse } from "../lib/http";
import { settingModel } from "../models/settingModel";
import { settingViews } from "../views/present";

type KeyParams = { key: string };

export const settingController = ({ db, config }: Ctx) => {
  const settings = settingModel(db);

  return {
    async list() {
      const rows = await settings.all();
      const previews = new Map(rows.map((r) => [r.key, mask(decrypt(r.value_enc, config.secretKey))]));
      return { settings: settingViews(rows, previews) };
    },

    async set(req: FastifyRequest<{ Params: KeyParams }>, reply: FastifyReply) {
      const key = SettingKey.safeParse(req.params.key);
      if (!key.success) return fail(reply, 404, "NOT_FOUND");
      const body = parse(SetSettingInput, req.body, reply);
      if (!body) return;
      await settings.set(key.data, encrypt(body.value, config.secretKey));
      return { ok: true };
    },

    async remove(req: FastifyRequest<{ Params: KeyParams }>, reply: FastifyReply) {
      const key = SettingKey.safeParse(req.params.key);
      if (!key.success) return fail(reply, 404, "NOT_FOUND");
      await settings.remove(key.data);
      return reply.code(204).send();
    },
  };
};
