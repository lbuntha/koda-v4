import type { ExploreLand, ExploreMap, Flat, Tile } from "./types";

/**
 * Land without an end. A land can describe any tile of itself; the engine
 * keeps the tiles round Koda, lays new ones ahead and lets go of those behind.
 * The child looks away from the screen (to -z), so more is kept there.
 */
const KEEP = { side: 1.5, ahead: 2.4, behind: 1 };
/** Koda walks this share of a tile before the kept tiles are counted again. */
const SHIFT = 0.35;

export const movedOn = (land: ExploreLand, middle: Flat, at: Flat): boolean => Math.abs(at.x - middle.x) > land.size * SHIFT || Math.abs(at.z - middle.z) > land.size * SHIFT;

/** The tiles round a point, nearest first. */
export function tilesRound(land: ExploreLand, at: Flat): Tile[] {
  const [x, z] = [at.x / land.size, at.z / land.size];
  const tiles: Tile[] = [];
  for (let j = Math.round(z - KEEP.ahead); j <= Math.round(z + KEEP.behind); j++) for (let i = Math.round(x - KEEP.side); i <= Math.round(x + KEEP.side); i++) tiles.push(land.tile(i, j));
  return tiles.sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
}

/** Those tiles as one map: for hiding, walking, and the child's own map. */
export function mapRound(land: ExploreLand, at: Flat, tiles: readonly Tile[] = tilesRound(land, at)): ExploreMap {
  const half = land.size / 2;
  const area = {
    left: Math.min(...tiles.map((t) => t.x)) - half, right: Math.max(...tiles.map((t) => t.x)) + half,
    back: Math.min(...tiles.map((t) => t.z)) - half, front: Math.max(...tiles.map((t) => t.z)) + half,
  };
  return {
    area,
    start: land.start,
    zones: tiles.map((t) => t.zone),
    spots: tiles.flatMap((t) => t.spots),
    solids: tiles.flatMap((t) => t.solids),
    sounds: tiles.flatMap((t) => t.sounds),
    drawing: land.drawing(area, tiles),
  };
}
