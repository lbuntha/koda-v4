import { fits, sanitiseLayout, type Layout } from "../../skills/kit/world3d/house/furniture";
import { DEFAULT_HOME_LAYOUT, HOME_PIECE_BY_ID, HOME_PIECES, HOME_SLOT_BY_ID } from "./homeFurniture";

/**
 * Where a child's furniture stands in Koda's Home, kept on this device.
 * (Every device starts from the same room; syncing the layout comes later.)
 */
const key = (learner: string) => `koda.home.layout.v1.${learner}`;

/** The pieces this child has: today, the starter furniture (the Shop adds more later). */
export const ownedPieces = (): string[] => HOME_PIECES.map((p) => p.id);

export function loadHomeLayout(learner: string): Layout {
  let saved: unknown = null;
  try {
    saved = JSON.parse(localStorage.getItem(key(learner)) ?? "null");
  } catch {
    saved = null;
  }
  const owned = new Set(ownedPieces());
  return sanitiseLayout(withNewPieces(saved), DEFAULT_HOME_LAYOUT, HOME_PIECE_BY_ID, HOME_SLOT_BY_ID, (id) => owned.has(id));
}

export function saveHomeLayout(learner: string, layout: Layout): void {
  try {
    localStorage.setItem(key(learner), JSON.stringify(layout));
  } catch {
    /* Storage full or off: the room still changes, just not for next time. */
  }
}

/** Pieces the child has that are not in the room (put away). */
export const storedPieces = (layout: Layout): string[] => {
  const inRoom = new Set(Object.values(layout));
  return ownedPieces().filter((id) => !inRoom.has(id));
};

/**
 * A room saved before a new piece with a job existed (the toy box): the new
 * piece goes in its own place, or the first free place it fits, so the
 * child's arrangement is kept rather than reset.
 */
export function withNewPieces(saved: unknown): unknown {
  if (!saved || typeof saved !== "object") return saved;
  const out: Record<string, unknown> = { ...(saved as Record<string, unknown>) };
  const has = new Set(Object.values(out));
  for (const [slotId, pieceId] of Object.entries(DEFAULT_HOME_LAYOUT)) {
    const piece = HOME_PIECE_BY_ID.get(pieceId);
    if (!piece?.role || has.has(pieceId)) continue;
    const free = [slotId, ...HOME_SLOT_BY_ID.keys()].find((id) => !out[id] && fits(HOME_SLOT_BY_ID.get(id)!, piece));
    if (free) {
      out[free] = pieceId;
      has.add(pieceId);
    }
  }
  return out;
}
