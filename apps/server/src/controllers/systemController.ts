import { ANDROID_VERSIONS, EXPO_SDKS, EXPO_SDK_IDS, TABLET_BREAKPOINT_DP, APP_VERSION } from "@builder/models";
import { CATALOG } from "@builder/schema";
import { randomUUID } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { Ctx } from "../app";
import { parse } from "../lib/http";

const SdkInput = z.object({ enabled: z.boolean() });

export const systemController = ({ config, db }: Ctx) => ({
  async worker() {
    const rows = (await db.query<{ key: string; value: any; updated_at: Date }>(
      "SELECT key, value, updated_at FROM system_state WHERE key IN ('worker.heartbeat', 'androidSdk.wanted', 'androidSdk.status')",
    )).rows;
    const get = (k: string) => rows.find((r) => r.key === k);
    const beat = get("worker.heartbeat");
    const seen = beat ? new Date(beat.value.at).getTime() : 0;
    return {
      worker: beat
        ? {
            lastSeen: beat.value.at,
            startedAt: beat.value.startedAt ?? null,
            online: Date.now() - seen < 60_000,
            sdkReady: Boolean(beat.value.sdkReady),
            version: (beat.value.version as string | undefined) ?? null,
            sdkHome: beat.value.sdkHome ?? null,
            sdkOnVolume: beat.value.sdkOnVolume ?? null,
            memory: (beat.value.memory as { ramMb: number; swapMb: number } | undefined) ?? null,
          }
        : null,
      androidSdk: { wanted: get("androidSdk.wanted")?.value ?? null, status: get("androidSdk.status")?.value ?? null },
    };
  },

  async setAndroidSdk(req: FastifyRequest, reply: FastifyReply) {
    const body = parse(SdkInput, req.body, reply);
    if (!body) return;
    const value = { enabled: body.enabled, requestId: randomUUID() };
    await db.query(
      "INSERT INTO system_state (key, value) VALUES ('androidSdk.wanted', $1::jsonb) ON CONFLICT (key) DO UPDATE SET value = $1::jsonb, updated_at = now()",
      [JSON.stringify(value)],
    );
    return { wanted: value };
  },

  async info() {
    return {
      version: APP_VERSION,
      iosEnabled: config.iosEnabled,
      tabletBreakpointDp: TABLET_BREAKPOINT_DP,
      androidVersions: ANDROID_VERSIONS,
      expoSdks: EXPO_SDK_IDS.map((id) => ({
        id,
        ...EXPO_SDKS[id],
        available: (config.availableSdks as string[]).includes(id),
      })),
      catalog: CATALOG,
    };
  },
});
