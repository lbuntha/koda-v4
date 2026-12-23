/**
 * Where the names over the City go, so nothing covers anything: a name stays
 * at its place when there is room, slides clear of a button, chip or card,
 * steps up or down past another name, and only then waits out of sight.
 */
export interface Rect { x: number; y: number; w: number; h: number }
export interface LabelBox {
  /** The point it belongs to, on screen; the name is centred on it. */
  x: number; y: number; w: number; h: number;
  friend: boolean;
  /** How far from the camera. */
  distance: number;
  /** Shown last frame. */
  shown: boolean;
}

const EDGE = 6;
const GAP = 4;
/** A hidden name needs this much more room to come back, so names never flicker at an edge. */
const RETURN_GAP = 8;

const hits = (a: Rect, b: Rect, gap: number) =>
  a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;

/** Each name's top left corner, or null for no room. `keepOut`: the buttons, chips and cards over the scene. */
export function layoutLabels(labels: readonly LabelBox[], keepOut: readonly Rect[], view: { w: number; h: number }): ({ x: number; y: number } | null)[] {
  const spots: ({ x: number; y: number } | null)[] = labels.map(() => null);
  const placed: Rect[] = [];
  // Friends first, then the nearest; a name already shown keeps its turn over one about as near.
  const rank = (l: LabelBox) => l.distance * (l.shown ? 0.85 : 1);
  const order = labels.map((_, i) => i).sort((a, b) => Number(labels[b].friend) - Number(labels[a].friend) || rank(labels[a]) - rank(labels[b]));
  for (const i of order) {
    const { x, y, w, h, friend, shown } = labels[i];
    const gap = shown ? GAP : GAP + RETURN_GAP;
    const inside = (left: number) => Math.max(EDGE, Math.min(view.w - w - EDGE, left));
    const home = inside(x - w / 2);
    const step = h + GAP + 1;
    const rows = friend ? [0, -1, -2, -3] : [0, -1, 1];
    for (const row of rows) {
      const top = y - h / 2 + row * step;
      if (top < EDGE || top + h > view.h - EDGE) continue;
      // Slide past a button at most half the name's width: it must still read as this place's name.
      const sides = keepOut.filter((r) => hits({ x: home, y: top, w, h }, r, gap))
        .flatMap((r) => [r.x + r.w + gap, r.x - w - gap])
        .filter((left) => Math.abs(left - home) <= w / 2 && inside(left) === left)
        .sort((a, b) => Math.abs(a - home) - Math.abs(b - home));
      const left = [home, ...sides].find((at) => {
        const box = { x: at, y: top, w, h };
        return !keepOut.some((r) => hits(box, r, gap)) && !placed.some((r) => hits(box, r, gap));
      });
      if (left === undefined) continue;
      spots[i] = { x: left, y: top };
      placed.push({ x: left, y: top, w, h });
      break;
    }
  }
  return spots;
}
