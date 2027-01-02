import type { Object3D } from "three";
import type { Area, Solid } from "../avatar/solids";
import type { HuntContext } from "../hunt/huntPlace";
import type { AnyKind, PeekWay } from "../hunt/types";
import type { Vec3 } from "../physics";
import type { Outdoor } from "../scenery";
import type { WorldSoundId } from "../sound/worldSounds";

export interface Flat {
  x: number;
  z: number;
}

export interface Zone {
  id: string;
  /** Something to see there, and its words; none for plain ground. */
  name?: string;
  x: number;
  z: number;
  /** Koda this near has been here. */
  r: number;
}

export interface Spot {
  id: string;
  zone: string;
  /** What stands there; the world file builds it, and its words come from `nooks.<cover>`. */
  cover: string;
  x: number;
  z: number;
  /** Where a friend starts to show, and which way it peeks. */
  edge: Vec3;
  way: PeekWay;
  /** Who fits here, and how far out each stands once Koda is near (0 to 1). */
  fits: Partial<Record<AnyKind, number>>;
}

/**
 * The part of a land round Koda. Plain data (no three.js), so hiding, routes
 * and tests all work without a screen; the scenery is then built on it.
 */
export interface ExploreMap {
  area: Area;
  start: { x: number; z: number };
  zones: readonly Zone[];
  spots: readonly Spot[];
  solids: readonly Solid[];
  /** What the child's map shows, and the scenery follows: paths, water, and where it can be crossed. */
  drawing: {
    paths: readonly (readonly Flat[])[];
    water: readonly (readonly Flat[])[];
    waterWidth: number;
    bridges: readonly Flat[];
    blocks: readonly (Flat & { w: number; d: number; color?: string })[];
    colors: { ground: string; path: string; water: string };
  };
  /** What the place itself sounds like, heard when Koda is near: water, wind, a bell. */
  sounds: readonly (Flat & { id: WorldSoundId; every: number })[];
}

/** One square of a land. The same land and place give the same tile every time. */
export interface Tile {
  id: string;
  i: number;
  j: number;
  /** Its middle. */
  x: number;
  z: number;
  zone: Zone;
  spots: readonly Spot[];
  solids: readonly Solid[];
  sounds: ExploreMap["sounds"];
}

/** A place that goes on for ever in every direction, described tile by tile. */
export interface ExploreLand {
  size: number;
  start: Flat;
  tile(i: number, j: number): Tile;
  drawing(area: Area, tiles: readonly Tile[]): ExploreMap["drawing"];
}

/** What stands on one tile, once built in its own group. */
export interface TileScene {
  /** The thing to shake and tap, for each spot. */
  covers: ReadonlyMap<string, Object3D>;
  /** Tall things that turn see-through when they stand between the child and Koda. */
  tall: readonly { node: Object3D; x: number; z: number }[];
}
/** What a world file returns: how to build a tile, and what goes along with Koda (the ground, the far view). */
export interface ExploreScene {
  lay(tile: Tile, ctx: HuntContext, base: Pick<Outdoor, "root" | "add">): TileScene;
  follow?(at: Flat): void;
  update?(dt: number): void;
}
export type ExploreWorld = (ctx: HuntContext, base: Pick<Outdoor, "root" | "add">, land: ExploreLand) => ExploreScene;
