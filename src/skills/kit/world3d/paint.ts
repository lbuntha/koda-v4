import type { CanvasTexture } from "three";

export const PAINT_FONT = "system-ui, 'Noto Sans Khmer', 'Khmer MN', sans-serif";

/** A picture painted by hand, for a sign or a poster; null where nothing can be drawn (tests). */
export function paintedTexture(three: typeof import("three"), w: number, h: number, paint: (pen: CanvasRenderingContext2D) => void): CanvasTexture | null {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext?.("2d");
  if (!pen) return null;
  paint(pen);
  const map = new three.CanvasTexture(canvas);
  map.colorSpace = three.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Sets the biggest size (down to `least`) at which the words fit on one line. */
export function fitFont(pen: CanvasRenderingContext2D, text: string, size: number, least: number, room: number) {
  for (; size > least; size -= 2) {
    pen.font = `800 ${size}px ${PAINT_FONT}`;
    if (pen.measureText(text).width <= room) break;
  }
  pen.font = `800 ${size}px ${PAINT_FONT}`;
}
