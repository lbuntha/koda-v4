import type { Point } from "../geometry/types";

export const PRACTICE_COPIES = 3;

export interface SlateFrame {
  x: number;
  y: number;
  size: number;
  copy: number;
}

/** Wide slates show the whole row. Square slates show the active copy at full size. */
export function slateFrames(width: number, height: number, activeCopy: number | null): SlateFrame[] {
  if (activeCopy === null || width < height * 2) {
    const size = Math.min(width, height);
    return [{ x: (width - size) / 2, y: (height - size) / 2, size, copy: activeCopy ?? 0 }];
  }

  const gap = height * 0.04;
  const size = Math.min(height, (width - gap * (PRACTICE_COPIES - 1)) / PRACTICE_COPIES);
  const left = (width - size * PRACTICE_COPIES - gap * (PRACTICE_COPIES - 1)) / 2;
  return Array.from({ length: PRACTICE_COPIES }, (_, copy) => ({
    x: left + copy * (size + gap),
    y: (height - size) / 2,
    size,
    copy,
  }));
}

/** Use the same square for displaying the guide and capturing its ink. */
export function slatePoint(frame: SlateFrame, point: Point): Point {
  return { x: ((point.x - frame.x) * 1000) / frame.size, y: ((point.y - frame.y) * 1000) / frame.size };
}
