import type { ExploreLand, ExploreMap, Flat, Tile } from "../../../kit/world3d/explore";
import type { Solid } from "../../../kit/world3d/avatar/solids";
import type { TreeKindId } from "../../../kit/world3d/props/trees";
import { COVERS, type CoverKind } from "./covers";
import fits from "./fits.json";

/**
 * Land that never ends, worked out from a number (the seed): walking back
 * finds the same land, and another seed is another land. Squares in threes
 * make it: one with a path, one with a river, one open; a path crosses every
 * row, over a bridge where it meets a river. Lines are sums of the whole
 * land, never of one square, so they join wherever two squares meet.
 */
export const SIZE = 14;
export const WATER = 2.3;
export const BRIDGE = 1.9;
/** Where things stand in a square: clear of path and river, and never one close in front of another. */
const SLOT = { x: 4.3, north: -4, south: 3.6, jitter: 0.4 };

/** A sight to walk to: its ground, and where its name goes. The world file builds it. */
export interface Mark {
  solids: readonly Solid[];
  /** Drawn on the child's map. */
  blocks?: readonly (Flat & { w: number; d: number; color?: string })[];
  sound?: { id: ExploreMap["sounds"][number]["id"]; every: number };
}
export interface LandStyle {
  covers: readonly CoverKind[];
  trees: readonly TreeKindId[];
  marks: Readonly<Record<string, Mark>>;
  colors: ExploreMap["drawing"]["colors"];
  /** Sounds of the open air. */
  air: readonly { id: ExploreMap["sounds"][number]["id"]; every: number }[];
}
export interface Tree extends Flat {
  s: number;
  kind: TreeKindId;
}
/** A square with what the scenery needs on top. */
export interface LandTile extends Tile {
  kind: "path" | "river" | "open";
  mark?: Flat & { name: string };
  trees: readonly Tree[];
  flowers?: Flat;
  bridge?: Flat;
  /** Its own dice, the same every time. */
  dice(salt: number): () => number;
}
export interface Lines {
  pathX(i: number, z: number): number;
  riverX(i: number, z: number): number;
  pathZ(j: number, x: number): number;
}
export type GrownLand = Omit<ExploreLand, "tile"> & { tile(i: number, j: number): LandTile; lines: Lines; style: LandStyle };

/** Numbers that look random and are the same each time for the same place. */
export function dice(...from: number[]): () => number {
  let n = from.reduce((h, v) => Math.imul(h ^ (v + 0x9e3779b9), 0x85ebca6b) ^ (h >>> 13), 0x2545f491);
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const KINDS = ["path", "river", "open"] as const;
export const kindOf = (i: number): LandTile["kind"] => KINDS[((i % 3) + 3) % 3];

export function growLand(style: LandStyle, seed: number): GrownLand {
  const turn = (salt: number, n: number) => dice(seed, salt, n)() * Math.PI * 2;
  const lines: Lines = {
    pathX: (i, z) => i * SIZE + Math.sin(z * 0.19 + turn(1, i)),
    riverX: (i, z) => i * SIZE + 1.1 * Math.sin(z * 0.17 + turn(2, i)),
    pathZ: (j, x) => j * SIZE + Math.sin(x * 0.19 + turn(3, j)),
  };
  const names = Object.keys(style.marks);
  const known = new Map<string, LandTile>();

  const grow = (i: number, j: number): LandTile => {
    const roll = dice(seed, 7, i, j);
    const pick = <T,>(list: readonly T[]): T => list[Math.floor(roll() * list.length)];
    const [x, z] = [i * SIZE, j * SIZE];
    const id = `${i},${j}`;
    const kind = kindOf(i);
    const home = !i && !j;

    /* Four corners: maybe a sight, two or three hiding places, a tree or flowers. */
    const corners = [[-1, SLOT.north], [1, SLOT.north], [-1, SLOT.south], [1, SLOT.south]].map(([side, dz]) => ({ x: x + side * SLOT.x, z: z + dz, order: roll() })).sort((a, b) => a.order - b.order);
    const nudge = () => (roll() - 0.5) * 2 * SLOT.jitter;
    let mark: LandTile["mark"];
    // The first sight is in front of Koda from the start.
    if (home || roll() < 0.45) {
      const at = corners.findIndex((c) => !home || c.z < 0);
      const [corner] = corners.splice(at, 1);
      mark = { name: pick(names), x: corner.x + Math.sign(corner.x - x) * 0.3, z: corner.z };
    }
    const spots = corners.splice(0, mark ? 2 : 3).map((corner, n) => {
      const cover = pick(style.covers);
      const { edge, way } = COVERS[cover];
      const [sx, sz] = [corner.x + nudge(), corner.z + nudge()];
      return { id: `${id}:${n}`, zone: id, cover, x: sx, z: sz, edge: { x: sx + edge.x, y: edge.y, z: sz + edge.z }, way, fits: (fits as Record<string, Tile["spots"][number]["fits"]>)[cover] ?? {} };
    });
    const [rest] = corners;
    const trees: Tree[] = [];
    let flowers: Flat | undefined;
    if (rest && roll() < 0.6) trees.push({ x: rest.x + nudge(), z: rest.z + nudge(), s: 1.1 + roll() * 0.35, kind: pick(style.trees) });
    else if (rest) flowers = { x: rest.x, z: rest.z };
    for (const side of [-1, 1]) {
      const tx = x + side * (6.7 + roll() * 0.25);
      const tz = z + (roll() - 0.5) * 11;
      if (Math.abs(tz - lines.pathZ(j, tx)) > 1.7) trees.push({ x: tx, z: tz, s: 1 + roll() * 0.45, kind: pick(style.trees) });
    }

    /* The river, shut but for its bridge. */
    const solids: Solid[] = [];
    let bridge: Flat | undefined;
    if (kind === "river") {
      bridge = { x, z };
      for (let n = 0; n < 8; n++) bridge = { x: lines.riverX(i, bridge.z), z: lines.pathZ(j, bridge.x) };
      const d = SIZE / 20;
      for (let n = 0; n < 20; n++) {
        const wz = z - SIZE / 2 + (n + 0.5) * d;
        if (Math.abs(wz - bridge.z) > BRIDGE / 2 + d / 2) solids.push({ x: lines.riverX(i, wz), z: wz, w: WATER, d: d + 0.02 });
      }
    }
    for (const spot of spots) for (const s of COVERS[spot.cover as CoverKind].solid) solids.push({ x: spot.x + s.x, z: spot.z + s.z, r: s.r });
    for (const tree of trees) solids.push({ x: tree.x, z: tree.z, r: 0.3 * tree.s });
    const sight = mark && style.marks[mark.name];
    for (const s of sight?.solids ?? []) solids.push({ ...s, x: mark!.x + s.x, z: mark!.z + s.z });

    const sounds: ExploreMap["sounds"][number][] = [];
    if (sight?.sound) sounds.push({ ...sight.sound, x: mark!.x, z: mark!.z });
    if (kind === "river") sounds.push({ id: "wave", every: 3.4 + roll(), x: lines.riverX(i, z + 3), z: z + 3 });
    else if (roll() < 0.35) sounds.push({ ...pick(style.air), x: x + nudge() * 8, z: z + nudge() * 8 });
    return {
      id, i, j, x, z, kind, mark, trees, flowers, bridge, spots, solids, sounds,
      zone: mark ? { id, name: mark.name, x: mark.x, z: mark.z + 2.5, r: 3.4 } : { id, x: kind === "river" ? bridge!.x : x, z: lines.pathZ(j, x), r: 4.5 },
      dice: (salt) => dice(seed, salt, i, j),
    };
  };
  const tile = (i: number, j: number): LandTile => {
    const id = `${i},${j}`;
    let made = known.get(id);
    if (!made) {
      // A long walk must not fill the phone: what was not used for long is worked out again.
      if (known.size > 200) known.delete(known.keys().next().value!);
      known.set(id, (made = grow(i, j)));
    }
    return made;
  };

  return {
    size: SIZE, start: { x: lines.pathX(0, 2.6), z: 2.6 }, lines, style, tile,
    drawing(area, tiles) {
      const line = (from: number, to: number, point: (t: number) => Flat) => Array.from({ length: 41 }, (_, n) => point(from + ((to - from) * n) / 40));
      const down = [...new Set(tiles.map((t) => t.i))];
      return {
        paths: [
          ...down.filter((i) => kindOf(i) === "path").map((i) => line(area.back, area.front, (z) => ({ x: lines.pathX(i, z), z }))),
          ...[...new Set(tiles.map((t) => t.j))].map((j) => line(area.left, area.right, (x) => ({ x, z: lines.pathZ(j, x) }))),
        ],
        water: down.filter((i) => kindOf(i) === "river").map((i) => line(area.back, area.front, (z) => ({ x: lines.riverX(i, z), z }))),
        waterWidth: WATER,
        bridges: tiles.flatMap((t) => (t as LandTile).bridge ?? []),
        blocks: tiles.flatMap((t) => {
          const { mark } = t as LandTile;
          return mark ? (style.marks[mark.name].blocks ?? []).map((b) => ({ ...b, x: mark.x + b.x, z: mark.z + b.z })) : [];
        }),
        colors: style.colors,
      };
    },
  };
}
