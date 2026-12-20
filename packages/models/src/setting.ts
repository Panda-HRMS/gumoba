import { z } from "zod";
import { Iso } from "./common";

export const SETTING_KEYS = [
  "eas.token",
  "ai.anthropic.apiKey",
  "ai.gemini.apiKey",
  "ai.openai.apiKey",
  "ai.custom.apiKey",
] as const;

export const SettingKey = z.enum(SETTING_KEYS);

export const SettingView = z.object({
  key: SettingKey,
  isSet: z.boolean(),
  preview: z.string().nullable(),
  updatedAt: Iso.nullable(),
});

export const SetSettingInput = z.object({ value: z.string().min(1).max(4096) });

export type SettingKey = z.infer<typeof SettingKey>;
export type SettingView = z.infer<typeof SettingView>;
