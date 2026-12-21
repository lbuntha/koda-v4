import { PLAYGROUND_STONES, STONE_HEIGHT } from "../../skills/kit/world3d/objects/publicObjects";
import type { CityKit } from "./cityKit";
import type { cityBuildings } from "./cityBuildings";
import type { cityStreets } from "./cityStreets";

/** Batch static architecture by material. Only playable buildings get doors or labels. */
export function townBlocks(kit: CityKit, buildings: ReturnType<typeof cityBuildings>, streets: ReturnType<typeof cityStreets>) {
  const { three, CITY } = kit;
  const town = CITY.scenery.town;
  if (!town) return;
  const { obstacles, solids } = buildings;
  const batches = new Map<string, import("three").Matrix4[]>();
  function box(color: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    const batch = batches.get(color) ?? [];
    batch.push(new three.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
    batches.set(color, batch);
  }

  const cream = "#fff2d9", slate = "#52687a", glass = "#497790", teal = "#227e78";
  const timber = "#b56d44", leaf = "#4d9960", stone = "#e5d7c1";
  for (const { x, z, w, d } of town.avenues) {
    const horizontal = w > d;
    const length = Math.max(w, d);
    box(slate, x, 0.008, z, w, 0.014, d);
    for (let i = -length / 2 + 1; i < length / 2; i += 3) {
      box(cream, x + (horizontal ? i : 0), 0.019, z + (horizontal ? 0 : i), horizontal ? 1.35 : 0.1, 0.006, horizontal ? 0.1 : 1.35);
    }
    // Stripe only the actual intersections with pedestrian paths.
    for (const { points } of streets.paving) {
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i];
        const cross = horizontal ? a.x : a.z;
        const start = horizontal ? a.z : a.x, end = horizontal ? b.z : b.x;
        const centre = horizontal ? z : x;
        if ((start - centre) * (end - centre) >= 0 || Math.abs(cross - (horizontal ? x : z)) > length / 2) continue;
        const cx = horizontal ? cross : x, cz = horizontal ? z : cross;
        box(slate, cx, 0.05, cz, horizontal ? 4 : 5, 0.012, horizontal ? 5 : 4);
        for (let j = -3; j <= 3; j++) {
          box(cream, cx + (horizontal ? 0 : j * 0.67), 0.06, cz + (horizontal ? j * 0.67 : 0),
            horizontal ? 3.6 : 0.34, 0.008, horizontal ? 0.34 : 3.6);
        }
      }
    }
  }

  function block(x: number, z: number, w: number, d: number, h: number, i: number) {
    const wall = [cream, "#efb993", "#d7dfeb", "#fae0b5"][i % 4];
    const roof = [teal, timber, slate][i % 3];
    const floors = Math.max(1, Math.round(h / 3.2));
    box(wall, x, h / 2, z, w, h, d);
    box(roof, x, h, z, w + 0.6, 0.36, d + 0.6);
    box(wall, x, h + 0.5, z, w * 0.56, 1, d * 0.62);
    for (let floor = 0; floor < floors; floor++) {
      const y = (floor + 0.52) * h / floors;
      box(glass, x, y, z, w + 0.06, 1.42, d + 0.06);
      box(cream, x, y - 0.83, z, w + 0.28, 0.15, d + 0.28);
    }
    for (const side of [-1, 1]) {
      for (let j = -2; j <= 2; j++) {
        box(wall, x + w * j * 0.23, h / 2, z + side * d / 2, 0.32, h, 0.24);
        box(wall, x + side * w / 2, h / 2, z + d * j * 0.23, 0.24, h, 0.32);
      }
      box(roof, x, 2.55, z + side * d / 2, w, 0.23, 1.3);
    }
    solids.push({ x, z, w, d });
    obstacles.push({ x, z, r: Math.hypot(w, d) / 2 });
  }
  town.blocks.forEach(([x, z, w, d, h], i) => block(x, z, w, d, h, i));

  // Distant towers use a solid silhouette and a handful of horizontal glass bands.
  const { north, east } = town.skyline;
  for (let i = 0; i < 30; i++) {
    const x = north.x + (i % 15) * 9, z = north.z - Math.floor(i / 15) * 13;
    if (x > streets.surface.west + streets.surface.offset(z) - 6) continue;
    const h = 8 + (i * 17 % 23), w = 5 + i % 3;
    box(i % 2 ? glass : "#94b6ca", x, h / 2, z, w, h, 8);
    for (let y = 3; y < h; y += 3) box("#d7dfeb", x, y, z, w + 0.22, 0.26, 8.22);
    box(slate, x, h + 0.4, z, w * 0.7, 0.9, 6);
    solids.push({ x, z, w, d: 8 });
  }

  for (const [x, z] of town.benches) {
    box(timber, x, 0.47, z, 2, 0.14, 0.6);
    box(timber, x, 0.84, z + 0.26, 2, 0.45, 0.1);
    for (const side of [-1, 1]) box(slate, x + side * 0.74, 0.22, z, 0.14, 0.44, 0.49);
    solids.push({ x, z, w: 2, d: 0.65 });
    obstacles.push({ x, z, r: 1.2 });
  }

  /* SC4-02: signposts, a post and a framed board readable from both sides. */
  for (const [x, z] of town.signs ?? []) {
    /* The post ends under the board: running up inside it, its face sat level with the board's
       and the two flickered. */
    box(slate, x, 0.58, z, 0.14, 1.16, 0.14);
    box("#7c3aed", x, 1.55, z, 1.24, 0.82, 0.1);
    box(cream, x, 1.55, z, 1.08, 0.66, 0.14);
    solids.push({ x, z, r: 0.3 });
    obstacles.push({ x, z, r: 0.45 });
  }

  /* SC4-04: a playground, a soft pad with stepping stones and a little arch. Koda hops on the
     stones, so they are not solid; walkers keep off the pad. */
  for (const [x, z] of town.playgrounds ?? []) {
    box("#f5e1dc", x, 0.015, z, 6, 0.03, 4.5);
    PLAYGROUND_STONES.forEach(([dx, dz], i) => {
      box(["#8b5cf6", "#0ea5e9", "#f43f5e", "#10b981"][i % 4], x + dx, STONE_HEIGHT / 2, z + dz, 0.9, STONE_HEIGHT, 0.9);
    });
    for (const side of [-1, 1]) {
      box("#7c3aed", x + side * 1.3, 1.1, z - 1.9, 0.18, 2.2, 0.18);
      solids.push({ x: x + side * 1.3, z: z - 1.9, r: 0.15 });
    }
    box("#7c3aed", x, 2.25, z - 1.9, 2.8, 0.2, 0.2);
    obstacles.push({ x, z, r: 2.6 });
  }

  // A planted park beside the promenade and a shaded viewing terrace.
  for (const { x, z } of town.gardens) {
    box("#76b477", x, 0.012, z, 10, 0.02, 7);
    for (const edge of [-1, 1]) {
      for (const cx of [x - 4, x + 4]) {
        const cz = z + edge * 2.6;
        box(stone, cx, 0.18, cz, 2.4, 0.36, 1);
        box(leaf, cx, 0.52, cz, 2.3, 0.42, 0.9);
        for (const dx of [-0.8, 0, 0.8]) box("#ffb66e", cx + dx, 0.8, cz, 0.42, 0.22, 0.4);
        solids.push({ x: cx, z: cz, w: 2.4, d: 1 });
        obstacles.push({ x: cx, z: cz, r: 1.45 });
      }
    }
  }
  const { x, z } = town.lookout;
  for (const dx of [-3, 3]) {
    for (const dz of [-2.7, 2.7]) {
      box(timber, x + dx, 1.65, z + dz, 0.27, 3.3, 0.27);
      solids.push({ x: x + dx, z: z + dz, r: 0.2 });
    }
    box(timber, x + dx, 3.3, z, 0.34, 0.26, 6.5);
  }
  for (let i = -5; i <= 5; i++) box(teal, x, 3.55, z + i * 0.64, 7.1, 0.26, 0.35);
  for (let i = 0; i < 16; i++) {
    const h = 5 + (i * 11) % 15;
    const tx = east.x + i % 3 * 5, tz = east.z + 8 * i;
    box(i % 2 ? "#94b6ca" : "#ccd9e3", tx, h / 2, tz, 7, h, 7);
    for (let floor = 2; floor < h; floor += 3) box(glass, tx, floor, tz, 7.1, 1.25, 7.1);
    box(slate, tx, h, tz, 7.3, 0.35, 7.3);
  }
  box(stone, x, 0.006, z, 9, 0.03, 9);
  for (const side of [-1, 1]) {
    box(teal, x, 0.36, z + side * 4, 8, 0.72, 0.8);
    box(leaf, x, 0.85, z + side * 4, 8.1, 0.45, 0.9);
    solids.push({ x, z: z + side * 4, w: 8, d: 1 });
    for (let j = -3; j <= 3; j++) box("#ffb66e", x + j, 1.15, z + side * 4, 0.4, 0.25, 0.38);
  }
  for (const [color, transforms] of batches) {
    const mesh = kit.instances(new three.BoxGeometry(), color, transforms);
    mesh.name = "city-block";
    mesh.castShadow = true;
  }
}
