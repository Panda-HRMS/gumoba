/** Browser-side image work for the app icon and splash. Everything is drawn on a canvas and exported as PNG. */

/** Loads a file or URL as an image. The object URL stays alive because previews show the same image. */
export async function loadImage(src: Blob | string): Promise<HTMLImageElement> {
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  try {
    await img.decode();
  } catch (e) {
    if (typeof src !== "string") URL.revokeObjectURL(url);
    throw e;
  }
  return img;
}

const canvas = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const toPng = (c: HTMLCanvasElement) => new Promise<Blob>((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error("Could not make the image"))), "image/png"));

/** Draws the image centered and contained in a box `size` wide, on a square canvas `side` wide. */
function drawContained(ctx: CanvasRenderingContext2D, img: HTMLImageElement, side: number, size: number) {
  const r = Math.min(size / img.naturalWidth, size / img.naturalHeight);
  const w = img.naturalWidth * r;
  const h = img.naturalHeight * r;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (side - w) / 2, (side - h) / 2, w, h);
}

/** The original, kept at most 1024 px on the long side, always PNG (SVGs become bitmaps here). */
export async function normalizeLogo(img: HTMLImageElement): Promise<Blob> {
  const r = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = canvas(Math.round(img.naturalWidth * r) || 1024, Math.round(img.naturalHeight * r) || 1024);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return toPng(c);
}

/** 1024 × 1024 icon: background color, logo covering `scale` of the side. */
export async function makeIcon(img: HTMLImageElement, background: string, scale: number): Promise<Blob> {
  const c = canvas(1024, 1024);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 1024, 1024);
  drawContained(ctx, img, 1024, 1024 * scale);
  return toPng(c);
}

/**
 * Android adaptive icon foreground: 1024 × 1024, transparent. Android shows only the middle
 * two thirds (72 of 108 dp) and masks it to the phone's shape, so the logo is drawn inside that.
 */
export async function makeAdaptive(img: HTMLImageElement, scale: number): Promise<Blob> {
  const c = canvas(1024, 1024);
  drawContained(c.getContext("2d")!, img, 1024, 1024 * (72 / 108) * scale);
  return toPng(c);
}

/** Splash image: transparent, at most 1024 px on the long side. */
export async function makeSplash(img: HTMLImageElement): Promise<Blob> {
  return normalizeLogo(img);
}
