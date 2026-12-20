import { z } from "zod";

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Use a color like #1F6F5C");

/** App icon and splash screen settings. The images themselves are stored as project assets. */
export const Branding = z.strictObject({
  /** Behind the logo on the app icon (and the Android adaptive icon layer). */
  iconBackground: hex.default("#FFFFFF"),
  /** How much of the icon the logo covers, 0.3 to 1. 1 means the image is already a full icon. */
  logoScale: z.number().min(0.3).max(1).default(0.7),
  splashBackground: hex.default("#FFFFFF"),
  splashDarkBackground: hex.optional(),
  /** Width of the splash image in dp. */
  splashImageWidth: z.number().int().min(80).max(320).default(200),
  /** The splash shows the logo unless a separate splash image was uploaded. */
  splashFromLogo: z.boolean().default(true),
});
export type Branding = z.infer<typeof Branding>;
export const DEFAULT_BRANDING: Branding = Branding.parse({});

export const ASSET_KINDS = ["logo", "icon", "adaptive", "splash"] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];
/** Max upload size per image. */
export const ASSET_MAX_BYTES = 3 * 1024 * 1024;

/** Files that can be uploaded for screens, by kind, with their size limits. */
export const MEDIA_TYPES = {
  image: { mimes: ["image/png", "image/jpeg", "image/webp", "image/gif"], maxBytes: 5 * 1024 * 1024 },
  video: { mimes: ["video/mp4", "video/webm"], maxBytes: 40 * 1024 * 1024 },
  audio: { mimes: ["audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/wav", "audio/x-wav", "audio/ogg"], maxBytes: 20 * 1024 * 1024 },
} as const;
export type MediaKind = keyof typeof MEDIA_TYPES;
export const MEDIA_MIMES: string[] = Object.values(MEDIA_TYPES).flatMap((t) => [...t.mimes]);
export const mediaKindOf = (mime: string): MediaKind | null =>
  (Object.entries(MEDIA_TYPES).find(([, t]) => (t.mimes as readonly string[]).includes(mime))?.[0] as MediaKind) ?? null;
export type MediaView = { id: string; name: string; mime: string; kind: MediaKind; size: number; createdAt: string; url: string };
