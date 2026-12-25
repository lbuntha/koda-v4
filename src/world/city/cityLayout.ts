import type { TreeKindId } from "../../skills/kit/world3d/props/trees";
import type { HouseLookId } from "../house/looks";
import type { CityPlaceId } from "./activities";

type Point = { x: number; z: number };
type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };

export type BuildingStyle =
  | "market" | "house" | "school" | "library" | "studio" | "pavilion" | "hall"
  | "park" | "forest" | "cafe" | "dome" | "lab" | "tower";

export interface CityBuilding {
  id: string;
  activity: CityPlaceId;
  at: Point;
  style: BuildingStyle;
  size: { w: number; h: number; d: number };
  wall: string;
  roof: string;
  entrance: { facing: "plaza" | number; stop: number; waitingOffset: number; rowSpacing: number };
}

/** Version 1 supports radial or authored streets and a north–south river. Units are metres, +z south. */
export interface CityLayout {
  id: string;
  schemaVersion: number;
  revision: number;
  nameKey: string;
  thumbnail: string;
  bounds: Bounds;
  cameraBounds: Bounds;
  camera?: { exitYaw: number; exitZoom: number; arrivalZoom: number; labelRange: number };
  spawns: { entrance: Point; avenue: Point; friend: Point };
  terrain: {
    ground: Point & { w: number; length: number; color: string };
    river: Point & { w: number; length: number; bankWidth: number; setback: number; bends?: readonly { z: number; offset: number }[] };
    bridges: readonly { id: string; z: number; overhang: number; width: number; railInset: number;
      deckY: number; thickness: number; rampLength: number }[];
  };
  paths: {
    streets: { kind: "radial" } | {
      kind: "network";
      /** Lines share junctions at identical vertices. */
      lines: readonly { kind: "sidewalk" | "crossing"; points: readonly Point[] }[];
    };
    plaza: Point & { r: number };
    ring: { r: number; w: number; walkRadius: number };
    /** The streets cars and buses drive, as one round trip. They keep right; the bus follows the corners as listed. */
    drive: {
      corners: readonly Point[];
      radius: number;
      /** From the middle of the road to the middle of a lane, and the whole road's width. */
      lane: number;
      width: number;
      /** Where children wait: on the pavement to the right of the bus. */
      stops: readonly (Point & { id: string })[];
    };
    avenue: { width: number; extension: number };
    spokes: { width: number; pavingOffset: number; approachOffset: number };
  };
  scenery: {
    mountains: readonly (readonly [x: number, z: number, height: number, color: string])[];
    towerSeed: number;
    towerCount: number;
    treeSeed: number;
    town?: {
      avenues: readonly (Point & { w: number; d: number })[];
      lookout: Point;
      gardens: readonly Point[];
      treeRows: readonly { x: number; levels: readonly number[]; /** Without it, any kind. */ kind?: TreeKindId }[];
      skyline: { north: Point; east: Point };
      benches: readonly [x: number, z: number][];
      /** SC4-02: signposts a child can read, from whichever side the path reaches them. */
      signs?: readonly [x: number, z: number][];
      /** SC4-04: small playgrounds, a soft pad with stepping stones to hop across. */
      playgrounds?: readonly [x: number, z: number][];
      /** Family houses in the styles of My house, their fronts to the south unless `facing` says so. `x`, `z`: the middle. */
      homes?: readonly { x: number; z: number; look: HouseLookId; facing?: number }[];
      /** Ground kept free of the scattered trees, so nothing hides what is behind it. */
      open?: readonly (Point & { w: number; d: number })[];
      blocks: readonly [x: number, z: number, width: number, depth: number, height: number][];
    };
  };
  buildings: readonly CityBuilding[];
}

/** Land inside bounds excludes the water strip. Decks and ramps are separate surfaces. */
export function crossingGeometry({ river, bridges }: CityLayout["terrain"]) {
  const west = river.x - river.w / 2;
  const east = river.x + river.w / 2;
  return {
    water: { minX: west, maxX: east, minZ: river.z - river.length / 2, maxZ: river.z + river.length / 2 },
    banks: [west - river.bankWidth / 2, east + river.bankWidth / 2],
    crossings: bridges.map((bridge) => {
      const minX = west - bridge.overhang;
      const maxX = east + bridge.overhang;
      const halfWidth = bridge.width / 2 - bridge.railInset;
      return {
        ...bridge,
        span: river.w + 2 * bridge.overhang,
        surfaceY: bridge.deckY + bridge.thickness / 2,
        deck: { minX, maxX, minZ: bridge.z - halfWidth, maxZ: bridge.z + halfWidth },
        westApproach: minX - bridge.rampLength,
        eastApproach: maxX + bridge.rampLength,
      };
    }),
  };
}
