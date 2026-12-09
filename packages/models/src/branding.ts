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
