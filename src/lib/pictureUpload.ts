/**
 * Getting a picture file ready for Image Studio.
 *
 * SVG goes up as markup. WebP, PNG and JPEG become one WebP of at most 1536 px
 * on its longest side and 256 KB, made in the browser so the server keeps one
 * raster format. The pure parts (names, sizes, the quality ladder) are tested
 * without a canvas.
 */
export const MAX_SIDE = 1536;
export const MAX_BYTES = 256 * 1024;
export const ACCEPT = ".svg,.webp,.png,.jpg,.jpeg,image/svg+xml,image/webp,image/png,image/jpeg";

export type PictureKind = "svg" | "raster";

/** "River Dolphin (2).webp" → "river-dolphin-2": the id rule the server uses. */
export function idFromFileName(name: string): string {
  return (
    name
      .replace(/\.[a-z0-9]+$/i, "")
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64)
      .replace(/-+$/g, "") || "picture"
  );
}

export const VALID_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** What a file is, by type then extension; null when Image Studio cannot take it. */
export function kindOf(file: { name: string; type: string }): PictureKind | null {
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  if (file.type === "image/svg+xml" || ext === "svg") return "svg";
  if (["image/webp", "image/png", "image/jpeg"].includes(file.type) || ["webp", "png", "jpg", "jpeg"].includes(ext)) return "raster";
  return null;
}

/** The size to draw at: never larger than it is, never past `max` on the longest side. */
export function fitWithin(w: number, h: number, max = MAX_SIDE): { w: number; h: number } {
  const scale = Math.min(1, max / Math.max(w, h, 1));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/** Tries good quality first, then lower, then smaller, until the picture fits in `MAX_BYTES`. */
export const LADDER: { quality: number; scale: number }[] = [
  { quality: 0.9, scale: 1 },
  { quality: 0.82, scale: 1 },
  { quality: 0.72, scale: 1 },
  { quality: 0.72, scale: 0.8 },
  { quality: 0.65, scale: 0.65 },
  { quality: 0.6, scale: 0.5 },
];

export type Encode = (w: number, h: number, quality: number) => Promise<Blob>;

export class PictureError extends Error {
  constructor(public code: "not_webp_capable" | "too_big" | "unreadable") {
    super(code);
  }
}

/** Runs the ladder with any encoder; the first result that fits wins. */
export async function encodeToFit(w: number, h: number, encode: Encode, maxBytes = MAX_BYTES): Promise<{ blob: Blob; w: number; h: number; quality: number }> {
  const base = fitWithin(w, h);
  for (const step of LADDER) {
    const size = { w: Math.max(1, Math.round(base.w * step.scale)), h: Math.max(1, Math.round(base.h * step.scale)) };
    const blob = await encode(size.w, size.h, step.quality);
    if (blob.type !== "image/webp") throw new PictureError("not_webp_capable");
    if (blob.size <= maxBytes) return { blob, ...size, quality: step.quality };
  }
  throw new PictureError("too_big");
}

/** A small WebP already within limits goes up untouched; anything else is redrawn as WebP. */
export async function prepareRaster(file: File): Promise<{ blob: Blob; w: number; h: number; converted: boolean }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new PictureError("unreadable");
  }
  try {
    const { width, height } = bitmap;
    if (file.type === "image/webp" && file.size <= MAX_BYTES && Math.max(width, height) <= MAX_SIDE) {
      return { blob: file, w: width, h: height, converted: false };
    }
    const encode: Encode = (w, h, quality) =>
      new Promise((resolve, reject) => {
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new PictureError("unreadable"));
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(bitmap, 0, 0, w, h);
        canvas.toBlob((b) => (b ? resolve(b) : reject(new PictureError("unreadable"))), "image/webp", quality);
      });
    const out = await encodeToFit(width, height, encode);
    return { blob: out.blob, w: out.w, h: out.h, converted: true };
  } finally {
    bitmap.close?.();
  }
}

/** Runs `task` over `items`, `limit` at a time, reporting each as it finishes. */
export async function runLimited<T>(items: T[], limit: number, task: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++];
      await task(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}
