import type { Group, Mesh, MeshStandardMaterial, Object3D } from "three";
import { createWater } from "../../../kit/world3d/effects/water";
import { gardenTrees } from "../../../kit/world3d/props/trees";
import { createCovers, stand, type Covers } from "../../../kit/world3d/hunt";
import { mergeStill } from "../../../kit/world3d/hunt/merge";
import type { ExploreScene, ExploreWorld, Flat } from "../../../kit/world3d/explore";
import { COVERS, type CoverKind } from "./covers";
import { BRIDGE, kindOf, SIZE, WATER, type GrownLand, type LandTile } from "./land";

type Ctx = Parameters<ExploreWorld>[0];
type Base = Parameters<ExploreWorld>[1];
/** Everything a sight is built with; `g` stands where the sight is. */
export interface Kit extends Base {
  three: Ctx["three"];
  motions: Ctx["motions"];
  covers: Covers;
  random(): number;
  g: Group;
}
export interface Look {
  sky: string;
  fog: string;
  stones: readonly string[];
  bridge: { boards: readonly [string, string]; rail: string };
  /** Slabs laid on the long path. */
  paving?: readonly string[];
  /** Posts beside the long path. */
  post?(kit: Kit): void;
  /** How each sight looks. True: it is tall, and turns to glass in front of Koda. */
  marks: Readonly<Record<string, (kit: Kit) => boolean>>;
  /** Far away on the horizon, always ahead. */
  skyline(kit: Kit): void;
}

const FLOWER = ["#f27aa6", "#ffffff", "#b48af0", "#ef6f5e"] as const;
const WOOD = ["#a06a48", "#8c5b3c", "#b57d57", "#97633f"] as const;
const ROCK = ["#a3adb1", "#8f9aa0", "#b4bcbf", "#87929a"] as const;
/** How far ahead the skyline is. */
const HORIZON = 27;

export function flower({ three, add }: Pick<Kit, "three" | "add">, root: Object3D, x: number, z: number, color: string): void {
  add(root, new three.CylinderGeometry(0.012, 0.016, 0.24, 4), "#4c9a48", x, 0.12, z).castShadow = false;
  for (let k = 0; k < 5; k++) add(root, new three.SphereGeometry(0.055, 5, 4), color, x + Math.cos(k * 1.257) * 0.06, 0.25, z + Math.sin(k * 1.257) * 0.06).castShadow = false;
}

/** The scenery of a land: one look for a world, built square by square as Koda walks. */
export const sceneryOf = (look: Look): ExploreWorld => (ctx, base, anyLand): ExploreScene => {
  const { three, scene, motion } = ctx;
  const land = anyLand as GrownLand;
  const { lines, style } = land;
  const { BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, DodecahedronGeometry, Mesh, MeshStandardMaterial } = three;
  scene.background = new three.Color(look.sky);
  scene.fog = new three.Fog(look.fog, 15, 33);
  const ground = base.add(base.root, new BoxGeometry(110, 0.4, 110), style.colors.ground, 0, -0.2, 0);
  ground.castShadow = false;

  /* The horizon: pale with distance already, so the mist does not swallow it. */
  const horizon = new three.Group();
  const mist = new three.Color(look.fog);
  const farAdd: Base["add"] = (parent, geometry, color, x = 0, y = 0, z = 0) => {
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ color: new three.Color(color).lerp(mist, 0.4), roughness: 0.9, flatShading: true }));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  look.skyline({ three, motions: ctx.motions, root: horizon, add: farAdd, covers: createCovers(three, farAdd), random: land.tile(0, 0).dice(5), g: horizon });
  mergeStill(three, horizon);
  horizon.traverse((node) => {
    const material = (node as Mesh).material as MeshStandardMaterial | undefined;
    if (material) material.fog = false;
  });
  base.root.add(horizon);

  const water = createWater(three, base.root, 0.04, motion);
  let ripples: Flat = { x: Infinity, z: 0 };
  const paint = {
    path: new MeshStandardMaterial({ color: style.colors.path, roughness: 0.9, side: three.DoubleSide }),
    water: new MeshStandardMaterial({ color: style.colors.water, roughness: 0.15, side: three.DoubleSide }),
  };
  /** A strip along a line of the land, from one edge of a square to the other. */
  const ribbon = (root: Object3D, along: "x" | "z", from: number, line: (t: number) => number, width: number, y: number, material: MeshStandardMaterial) => {
    const points: number[] = [];
    const index: number[] = [];
    const steps = 20;
    for (let n = 0; n <= steps; n++) {
      const t = from + (n / steps) * SIZE;
      const half = (width / 2) * (1 + 0.06 * Math.sin(t * 2.3));
      const middle = line(t);
      const slope = (line(t + 0.05) - line(t - 0.05)) / 0.1;
      const long = Math.hypot(1, slope);
      for (const side of [-1, 1]) {
        const [a, b] = [t - (side * half * slope) / long, middle + (side * half) / long];
        points.push(...(along === "x" ? [a, y, b] : [b, y, a]));
      }
      // Wound so that the top is the front, whichever way the strip runs.
      const [a, b, c, d] = [n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 3];
      if (n < steps) index.push(...(along === "x" ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
    }
    const shape = new three.BufferGeometry();
    shape.setAttribute("position", new three.Float32BufferAttribute(points, 3));
    shape.setAttribute("normal", new three.Float32BufferAttribute(points.map((_, n) => (n % 3 === 1 ? 1 : 0)), 3));
    shape.setIndex(index);
    const mesh = new Mesh(shape, material);
    mesh.receiveShadow = true;
    root.add(mesh);
  };

  return {
    lay(anyTile, { motions }, { root, add }) {
      const tile = anyTile as LandTile;
      const { i, j, x, z, kind, mark, bridge } = tile;
      const random = tile.dice(11);
      const covers = createCovers(three, add);
      const kit: Omit<Kit, "g"> = { three, motions, root, add, covers, random };
      const [left, back] = [x - SIZE / 2, z - SIZE / 2];

      /* Path, river and bridge. */
      ribbon(root, "x", left, (t) => lines.pathZ(j, t), 1.35, 0.014, paint.path);
      if (kind === "path") ribbon(root, "z", back, (t) => lines.pathX(i, t), 1.45, 0.018, paint.path);
      if (kind === "path" && look.paving) {
        const row = SIZE / 18;
        for (let n = 0; n < 18; n++) for (const c of [-1, 0, 1]) {
          const at = back + (n + 0.5) * row;
          add(root, new BoxGeometry(0.72, 0.05, row - 0.05), look.paving[(n * 2 + c + 3) % look.paving.length], lines.pathX(i, at) + c * 0.76 + (n % 2) * 0.07, 0.035, at).castShadow = false;
        }
      }
      if (kind === "path" && look.post) for (const dz of [-6.2, -2.6, 2.6, 6.2]) for (const side of [-1, 1]) {
        const at = z + dz;
        look.post({ ...kit, g: stand(root, new three.Group(), lines.pathX(i, at) + side * 1.55, at) as Group });
      }
      if (bridge) {
        ribbon(root, "z", back, (t) => lines.riverX(i, t), WATER, 0.03, paint.water);
        for (let n = 0; n < 22; n++) for (const side of [-1, 1]) {
          const at = back + (n + random() * 0.5) * (SIZE / 22);
          if (Math.abs(at - bridge.z) > BRIDGE / 2 + 0.2) add(root, new DodecahedronGeometry(0.15 + random() * 0.17, 0), look.stones[Math.floor(random() * look.stones.length)], lines.riverX(i, at) + side * (WATER / 2 + random() * 0.12), 0.04, at);
        }
        const { boards, rail } = look.bridge;
        const half = WATER / 2 + 0.3;
        for (let n = 0; n <= 8; n++) add(root, new BoxGeometry(0.32, 0.06, BRIDGE), boards[n % 2], bridge.x - half + (n / 8) * half * 2, 0.05, bridge.z);
        for (const side of [-1, 1]) {
          for (const end of [-half, 0, half]) add(root, new CylinderGeometry(0.06, 0.07, 0.6, 7), boards[1], bridge.x + end, 0.3, bridge.z + side * (BRIDGE / 2));
          add(root, new CylinderGeometry(0.04, 0.04, half * 2 + 0.1, 6), rail, bridge.x, 0.56, bridge.z + side * (BRIDGE / 2)).rotation.z = Math.PI / 2;
        }
      }

      /* What can fade: trees, and a tall sight. */
      const tall: { node: Object3D; x: number; z: number }[] = tile.trees.map((tree) => {
        const node = new three.Group();
        root.add(node);
        gardenTrees(three, node, [tree]);
        return { node, x: tree.x, z: tree.z };
      });
      if (mark) {
        const g = stand(root, new three.Group(), mark.x, mark.z) as Group;
        if (look.marks[mark.name]({ ...kit, g })) tall.push({ node: g, x: mark.x, z: mark.z });
      }

      /* Grass, flowers and ferns, only on open ground. */
      const open = (p: Flat, room = 0) =>
        Math.abs(p.z - lines.pathZ(j, p.x)) > 0.95 + room && (kind !== "path" || Math.abs(p.x - lines.pathX(i, p.z)) > (look.post ? 1.9 : 1) + room) && (kind !== "river" || Math.abs(p.x - lines.riverX(i, p.z)) > WATER / 2 + 0.5 + room)
        && tile.spots.every((s) => Math.hypot(s.x - p.x, s.z - p.z) > 1.5 + room) && (!mark || Math.hypot(p.x - mark.x, p.z - mark.z) > 2.3 + room);
      const somewhere = () => ({ x: left + random() * SIZE, z: back + random() * SIZE });
      for (let n = 0; n < 34; n++) {
        const p = somewhere();
        if (!open(p)) continue;
        if (n % 4) for (const lean of [-0.45, 0, 0.45]) {
          const blade = add(root, new ConeGeometry(0.05, 0.3, 4), lean ? "#5aa646" : "#6cb854", p.x + lean * 0.16, 0.14, p.z);
          blade.rotation.z = -lean;
          blade.castShadow = false;
        } else flower(kit, root, p.x, p.z, FLOWER[n % 3 ? 0 : (n / 4) % 4]);
      }
      for (let n = 0; n < 4; n++) {
        const p = somewhere();
        // Nothing tall just in front of a hiding place.
        if (open(p, 0.3) && tile.spots.every((s) => Math.abs(s.x - p.x) > 1.4 || p.z < s.z)) stand(root, covers.fern(), p.x, p.z, 0.7 + random() * 0.5);
      }
      if (tile.flowers) for (let n = 0; n < 16; n++) {
        const a = n * 2.4;
        flower(kit, root, tile.flowers.x + Math.cos(a) * 0.32 * Math.sqrt(n), tile.flowers.z + Math.sin(a) * 0.3 * Math.sqrt(n), FLOWER[n % 4]);
      }

      /* A butterfly here and there, kept behind the hiding places. */
      if (random() < 0.4) {
        const butterfly = new three.Group();
        const color = ["#8a63d8", "#ef6fa4", "#4aa5e0"][Math.floor(random() * 3)];
        for (const side of [-1, 1]) {
          const wing = add(butterfly, new CircleGeometry(0.075, 12), color, side * 0.065);
          wing.material = new MeshStandardMaterial({ color, side: three.DoubleSide });
          wing.scale.y = 1.3;
          motions.add(wing, { motion: "flutter" });
        }
        butterfly.position.set(x + (random() - 0.5) * 6, 1.25, z - 5.6);
        butterfly.rotation.x = -0.5;
        root.add(butterfly);
        motions.add(butterfly, { motion: "bob", amount: 0.2, speed: 1.1 });
      }

      const build: Record<CoverKind, () => Object3D> = {
        log: covers.log, stump: covers.stump, bush: covers.bush, thicket: covers.bush, barrel: covers.barrel, jar: () => covers.jar(),
        rocks: () => covers.blocks(ROCK), stones: () => covers.blocks(look.stones), crates: () => covers.blocks(WOOD),
      };
      return {
        tall,
        covers: new Map(tile.spots.map((spot) => {
          const cover = spot.cover as CoverKind;
          return [spot.id, stand(root, build[cover](), spot.x, spot.z, COVERS[cover].size, COVERS[cover].turn ?? 0)];
        })),
      };
    },
    follow(at) {
      ground.position.set(at.x, -0.2, at.z - 12);
      horizon.position.set(at.x, 0, at.z - HORIZON);
      if (Math.hypot(at.x - ripples.x, at.z - ripples.z) < 3) return;
      ripples = { x: at.x, z: at.z };
      const near = Math.round(at.x / SIZE);
      const river = [near, near - 1, near + 1].find((i) => kindOf(i) === "river")!;
      const middle = lines.riverX(river, at.z - 3);
      water.idle({ minX: middle - 0.6, maxX: middle + 0.6, minZ: at.z - 7, maxZ: at.z + 2 }, 0.9);
    },
    update: (dt) => water.update(dt),
  };
};
