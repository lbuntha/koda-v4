import { sanitiseLayout, type Layout } from "../../skills/kit/world3d/house/furniture";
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
  return sanitiseLayout(saved, DEFAULT_HOME_LAYOUT, HOME_PIECE_BY_ID, HOME_SLOT_BY_ID, (id) => owned.has(id));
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
