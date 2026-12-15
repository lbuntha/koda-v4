import { fits, moveTo, placesFor, sanitiseLayout, type Layout } from "../../skills/kit/world3d/house/furniture";
import { ownedFurniture } from "../../lib/shop";
import { SyncEngine } from "../../lib/sync/engine";
import { nudgeKey, storageKeyFor } from "../../lib/sync/kinds";
import { DEFAULT_HOME_LAYOUT, HOME_PIECE_BY_ID, HOME_PIECES, HOME_SLOT_BY_ID, HOME_SLOTS } from "./homeFurniture";

/**
 * Where a child's furniture stands in Koda's Home: their synced `roomLayout`
 * record (`{rooms: {home: {slot: piece}}}`), so a new phone shows the same
 * room and the furniture they bought. A room kept only on this device before
 * syncing carries over the first time.
 */
const syncedKey = (learner: string) => storageKeyFor("roomLayout", learner)!;
const oldKey = (learner: string) => `koda.home.layout.v1.${learner}`;

const read = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
};

/** The pieces this child has: the starter furniture, and what they bought in the Shop. */
export const ownedPieces = (learner: string): string[] => [...HOME_PIECES.map((p) => p.id), ...ownedFurniture(learner)];

export function loadHomeLayout(learner: string): Layout {
  const synced = read(syncedKey(learner)) as { rooms?: { home?: unknown } } | null;
  const saved = synced?.rooms?.home ?? read(oldKey(learner));
  const owned = new Set(ownedPieces(learner));
  return sanitiseLayout(withNewPieces(saved), DEFAULT_HOME_LAYOUT, HOME_PIECE_BY_ID, HOME_SLOT_BY_ID, (id) => owned.has(id));
}

export function saveHomeLayout(learner: string, layout: Layout): void {
  const key = syncedKey(learner);
  const before = read(key) as { rooms?: Record<string, unknown> } | null;
  const body = { rooms: { ...(before?.rooms ?? {}), home: layout } };
  try {
    localStorage.setItem(key, JSON.stringify(body));
    nudgeKey(key);
  } catch {
    /* Storage full or off: still sent, so other phones get it. */
  }
  SyncEngine.recordDoc("roomLayout", learner, body, { learnerId: learner });
}

/** Told when this child's room may have changed: a layout pulled from another phone. */
export function subscribeHomeLayout(learner: string, fn: () => void): () => void {
  const key = syncedKey(learner);
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) fn();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

/** Pieces the child has that are not in the room: they wait in the toy box. */
export const storedPieces = (layout: Layout, learner: string): string[] => {
  const inRoom = new Set(Object.values(layout));
  return ownedPieces(learner).filter((id) => !inRoom.has(id));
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
    /* A piece doing the same job is already there (a Khmer toy box): nothing to add. */
    if ([...has].some((id) => typeof id === "string" && HOME_PIECE_BY_ID.get(id)?.role === piece.role)) continue;
    const free = [slotId, ...HOME_SLOT_BY_ID.keys()].find((id) => !out[id] && fits(HOME_SLOT_BY_ID.get(id)!, piece));
    if (free) {
      out[free] = pieceId;
      has.add(pieceId);
    }
  }
  return out;
}

/**
 * Where a piece goes when a child tries it (in the Shop) or buys it: an empty
 * place it fits, so the room gains a piece; with none free, in place of the
 * same kind of piece (a bed for a bed), else the first place it fits. A piece
 * it replaces goes to the toy box. Null when it fits nowhere.
 */
export function tryPlace(layout: Layout, pieceId: string): Layout | null {
  if (Object.values(layout).includes(pieceId)) return layout;
  const piece = HOME_PIECE_BY_ID.get(pieceId);
  if (!piece) return null;
  const empty = HOME_SLOTS.filter((s) => !layout[s.id] && fits(s, piece)).map((s) => s.id);
  const shape = pieceId.split(":")[0];
  const same = Object.keys(layout).filter((slot) => layout[slot].split(":")[0] === shape);
  for (const slot of [...empty, ...same, ...placesFor(layout, pieceId, HOME_PIECE_BY_ID, HOME_SLOT_BY_ID)]) {
    const out = moveTo(layout, pieceId, slot, HOME_PIECE_BY_ID, HOME_SLOT_BY_ID);
    if (out) return out.layout;
  }
  return null;
}
