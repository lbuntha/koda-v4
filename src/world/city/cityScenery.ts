import { cityTraffic } from "./cityTraffic";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { OUTDOORS } from "../worldLook";
import { townHomes } from "./townHomes";
import { townBlocks } from "./townBlocks";
import { closest } from "../../skills/kit/world3d/activities/route";
import { cityStreets } from "./cityStreets";
import { doorFront } from "./places";
import type { cityBuildings } from "./cityBuildings";
import { seeded, type CityKit } from "./cityKit";

export function cityScenery(kit: CityKit, buildings: ReturnType<typeof cityBuildings>) {
  const { three, root, motion, motions, add, group, mat, CITY, CITY_PLACES, ENTRANCE, PLAZA } = kit;
  const { BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, TorusGeometry } = three;
  const { obstacles, solids } = buildings;
  /* Ground, the river on the right, mountains and the skyline far away. */
  const { ground, river: RIVER } = CITY.terrain;
  const streets = cityStreets(CITY);
  const { surface, roads, paving, waterfront } = streets;
  const updateDistricts = townBlocks(kit, buildings, streets);
  townHomes(kit, buildings);
  const { banks, crossings } = surface;
  const { avenue, spokes: paths, ring: ROAD } = CITY.paths;
  add(root, new BoxGeometry(ground.w, 0.2, ground.length), ground.color, ground.x, -0.1, ground.z, { shadow: false });
  const sections = [RIVER.z - RIVER.length / 2, ...surface.bends.map(b => b.z), RIVER.z + RIVER.length / 2];
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1], b = sections[i];
    const shift = surface.offset(b) - surface.offset(a);
    const z = (a + b) / 2;
    const strip = (width: number, height: number) => {
      const geometry = new BoxGeometry(width, height, b - a);
      geometry.applyMatrix4(new three.Matrix4().makeShear(0, 0, 0, 0, shift / (b - a), 0));
      return geometry;
    };
    const river = add(root, strip(RIVER.w, 0.05), "#5ec4ee", RIVER.x + surface.offset(z), 0.02, z, { shadow: false });
    Object.assign(river.material, { roughness: 0.2, metalness: 0.1 });
    for (const x of banks) {
      add(root, strip(RIVER.bankWidth, 0.2), "#d8c7a8", x + surface.offset(z), 0.08, z, { shadow: false });
    }
  }
  for (const crossing of crossings) {
    const { span, thickness, width, deckY, deck } = crossing;
    const bridge = group(RIVER.x + surface.offset(crossing.z), 0, crossing.z);
    add(bridge, new BoxGeometry(span, thickness, width), "#c08a55", 0, deckY, 0);
    for (const side of [-1, 1]) {
      const { rampLength, surfaceY } = crossing;
      const ramp = add(bridge, new BoxGeometry(Math.hypot(rampLength, surfaceY), 0.06, width),
        "#c08a55", side * (span + rampLength) / 2, surfaceY / 2 - 0.03, 0);
      ramp.rotation.z = -side * Math.atan2(surfaceY, rampLength);
    }
    for (const z of [deck.minZ, deck.maxZ]) {
      add(bridge, new BoxGeometry(span, 0.45, 0.1), "#a16f43", 0, deckY + 0.3, z - crossing.z);
    }
  }
  for (const [x, z, h, c] of CITY.scenery.mountains) {
    add(root, new ConeGeometry(h * 0.75, h, 6), c, x, h / 2 - 0.5, z, { shadow: false });
    add(root, new ConeGeometry(h * 0.22, h * 0.3, 6), "#ffffff", x, h - 0.5 - h * 0.15, z, { shadow: false });
  }
  const towers = seeded(CITY.scenery.towerSeed);
  for (let i = 0; i < CITY.scenery.towerCount; i++) {
    const h = 14 + towers() * 30;
    const w = 4 + towers() * 4;
    add(root, new BoxGeometry(w, h, w), OUTDOORS.far[i % 3], 15 + i * 6.5, h / 2, -100 - towers() * 15, { shadow: false });
  }

  /* Koda Plaza: paving, a road round it, paths out to every door, the Koda statue fountain. */
  add(root, new CylinderGeometry(PLAZA.r, PLAZA.r, 0.06, 48), "#f1edf7", 0, 0.03, 0, { shadow: false });
  const ring = add(root, new TorusGeometry(ROAD.r, ROAD.w, 4, 72), "#d4cce4", 0, 0.01, 0, { shadow: false });
  ring.rotation.x = Math.PI / 2;
  ring.scale.z = 0.05;
  if (CITY.paths.streets.kind === "radial") {
    const end = ENTRANCE.z + avenue.extension;
    add(root, new BoxGeometry(avenue.width, 0.05, end - PLAZA.r), OUTDOORS.pavement, 0, 0.025, (end + PLAZA.r) / 2, { shadow: false });
  }
  const lines = [...paving, ...waterfront.map(points => ({ kind: "sidewalk", points }))];
  const pathsByColor = new Map<string, import("three").Matrix4[]>();
  for (const { points, kind } of lines) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      if (!length) continue;
      const color = kind === "crossing" ? OUTDOORS.line : OUTDOORS.pavement;
      const batch = pathsByColor.get(color) ?? [];
      const transform = new three.Matrix4().makeRotationY(Math.atan2(b.x - a.x, b.z - a.z));
      transform.scale(new three.Vector3(paths.width, 0.04, length + (i < points.length - 1 ? 1.6 : 0)));
      batch.push(transform.setPosition((a.x + b.x) / 2, 0.022, (a.z + b.z) / 2));
      pathsByColor.set(color, batch);
    }
  }
  for (const [color, batch] of pathsByColor) kit.instances(new BoxGeometry(), color, batch);

  const fountain = group(0, 0, 0);
  fountain.scale.setScalar(1.6);
  add(fountain, new CylinderGeometry(1.7, 1.85, 0.42, 32), "#c7d2fe", 0, 0.21);
  const water = add(fountain, new CylinderGeometry(1.52, 1.52, 0.06, 32), "#7dd3fc", 0, 0.42, 0, { glow: true, shadow: false });
  if (motion) motions.add(water, { motion: "breathe", amount: 0.015, speed: 1.2 });
  add(fountain, new CylinderGeometry(0.55, 0.65, 0.7, 16), "#e0e7ff", 0, 0.75);
  /* The Koda statue: a friendly violet bear holding a star. */
  const statue = group(0, 1.1, 0, fountain);
  add(statue, new SphereGeometry(0.6, 16, 12), "#8b5cf6", 0, 0.55, 0).scale.set(1, 1.1, 0.9);
  add(statue, new SphereGeometry(0.55, 16, 12), "#8b5cf6", 0, 1.45, 0);
  for (const x of [-0.42, 0.42]) add(statue, new SphereGeometry(0.2, 12, 8), "#7c3aed", x, 1.9, 0);
  add(statue, new SphereGeometry(0.26, 12, 8), "#ede9fe", 0, 1.33, 0.42).scale.set(1, 0.75, 0.6);
  for (const x of [-0.18, 0.18]) add(statue, new SphereGeometry(0.06, 8, 6), "#1e1b4b", x, 1.55, 0.48);
  const star = add(statue, new ConeGeometry(0.22, 0.1, 5), "#c4b5fd", 0, 0.65, 0.62, { glow: true });
  star.rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const jet = add(fountain, new SphereGeometry(0.09, 8, 6), "#bae6fd", Math.cos(a) * 1.05, 0.62, Math.sin(a) * 1.05, { glow: true, shadow: false });
    if (motion) motions.add(jet, { motion: "bob", amount: 0.18, speed: 2.2 }, { phase: i });
  }

  /* Trees (green, and pink in flower), in two batched meshes each part: light on a phone. */
  {
    const random = seeded(CITY.scenery.treeSeed);
    const spots: { x: number; z: number; s: number; pink: boolean }[] = [];
    const town = CITY.scenery.town;
    for (const { x, levels } of town?.treeRows ?? []) {
      for (const z of levels) {
        if (obstacles.some(o => Math.hypot(x - o.x, z - o.z) < o.r + 1.3)) continue;
        spots.push({ x, z, s: 1.25, pink: z % 3 === 0 });
      }
    }
    const clear = (x: number, z: number) => {
      if (town?.avenues.some(a => Math.abs(x - a.x) < a.w / 2 + 0.8 && Math.abs(z - a.z) < a.d / 2 + 0.8)) return false;
      if (town?.open?.some(a => Math.abs(x - a.x) < a.w / 2 && Math.abs(z - a.z) < a.d / 2)) return false;
      if (town && Math.hypot(x - town.lookout.x, z - town.lookout.z) < 6) return false;
      if (Math.hypot(x, z) < PLAZA.r + 2.2) return false;
      if (Math.abs(x) < 3.5 && z > 0) return false; // the avenue
      if (x > surface.west + surface.offset(z) - 3 && x < surface.east + surface.offset(z) + 3) return false; // the river
      for (const { points: line } of lines) {
        // Keep every path to a door clear, bends and all.
        for (let i = 1; i < line.length; i++) {
          const a = line[i - 1];
          const b = line[i];
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
          if (Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < 2.6) return false;
        }
      }
      for (const o of obstacles) if (Math.hypot(x - o.x, z - o.z) < o.r + 1.1) return false;
      for (const p of CITY_PLACES) {
        const f = doorFront(p, 1.2);
        if (Math.hypot(x - f.x, z - f.z) < 2.2) return false;
      }
      return spots.every((t) => Math.hypot(x - t.x, z - t.z) > 2.6);
    };
    for (let i = 0; i < 3000 && spots.length < 260; i++) {
      const x = -75 + random() * 150;
      const z = -70 + random() * 120;
      if (clear(x, z)) spots.push({ x, z, s: 0.8 + random() * 0.5, pink: random() < 0.25 });
    }
    /* The same round trees as on the house's street: three soft balls in one shape. */
    const ball = (x: number, y: number, r: number) => new three.IcosahedronGeometry(r, 1).translate(x, y, 0).toNonIndexed();
    const crown = mergeGeometries([ball(0, 0.18, 0.72), ball(-0.42, -0.18, 0.54), ball(0.45, -0.14, 0.55)])!;
    /* Smooth: a ball's own directions, not its flat faces. */
    {
      const at = crown.getAttribute("position"), normal = crown.getAttribute("normal");
      const each = at.count / 3;
      [[0, 0.18], [-0.42, -0.18], [0.45, -0.14]].forEach(([cx, cy], b) => {
        for (let i = b * each; i < (b + 1) * each; i++) {
          const v = new three.Vector3(at.getX(i) - cx, at.getY(i) - cy, at.getZ(i)).normalize();
          normal.setXYZ(i, v.x, v.y, v.z);
        }
      });
    }
    const leaves = (color: string) => new three.MeshStandardMaterial({ color, roughness: 0.85 });
    const trunk = new three.InstancedMesh(new CylinderGeometry(0.14, 0.2, 1.2, 6), mat(OUTDOORS.trunk), spots.length);
    const green = new three.InstancedMesh(crown, leaves(OUTDOORS.leaf), spots.filter((t) => !t.pink).length);
    const pink = new three.InstancedMesh(crown, leaves(OUTDOORS.blossom), spots.filter((t) => t.pink).length);
    const m = new three.Matrix4();
    const q = new three.Quaternion();
    let gi = 0;
    let pi = 0;
    spots.forEach((t, i) => {
      m.compose(new three.Vector3(t.x, 0.6 * t.s, t.z), q, new three.Vector3(t.s, t.s, t.s));
      trunk.setMatrixAt(i, m);
      m.compose(new three.Vector3(t.x, 1.75 * t.s, t.z), q, new three.Vector3(t.s, t.s * 1.05, t.s));
      if (t.pink) pink.setMatrixAt(pi++, m);
      else green.setMatrixAt(gi++, m);
    });
    for (const mesh of [trunk, green, pink]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
    }
    for (const t of spots) {
      obstacles.push({ x: t.x, z: t.z, r: 0.55 * t.s });
      solids.push({ x: t.x, z: t.z, r: 0.25 * t.s });
    }
  }

  /* Lamps along the avenue and every path, and round the plaza. */
  {
    const lamps: typeof obstacles = [];
    roads.hazards = lamps;
    const spots: { x: number; z: number }[] = [];
    if (CITY.paths.streets.kind === "radial") for (let z = PLAZA.r + 5; z < ENTRANCE.z + 4; z += 7) spots.push({ x: -2.6, z }, { x: 2.6, z });
    /* Along each door's path (its bends too), every 8 m, side to side. */
    for (const { points: line } of paving) {
      let i = 0;
      for (let k = 1; k < line.length; k++) {
        const a = line[k - 1];
        const b = line[k];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        if (!len) continue;
        const ux = (b.x - a.x) / len;
        const uz = (b.z - a.z) / len;
        for (let d = k === 1 ? 4 : 3; d < len - (k === line.length - 1 ? 2.5 : 1); d += 8, i++) {
          const side = i % 2 ? 1.7 : -1.7;
          spots.push({ x: a.x + ux * d - uz * side, z: a.z + uz * d + ux * side });
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.5;
      spots.push({ x: Math.cos(a) * PLAZA.r, z: Math.sin(a) * PLAZA.r });
    }
    const busStops = cityTraffic(CITY, roads).bus?.stops ?? [];
    for (const { x, z } of spots) {
      // Never where the bus stops and children wait for it.
      if (busStops.some(stop => closest(stop.at, stop.wait, { x, z }).d < 1.3)) continue;
      // Never on the road.
      if (CITY.scenery.town?.avenues.some(a => Math.abs(x - a.x) < a.w / 2 + 0.3 && Math.abs(z - a.z) < a.d / 2 + 0.3)) continue;
      // A lamp beside one path can sit directly across another at a junction.
      if (roads.links.some(([a, b]) => closest(roads.points[a], roads.points[b], { x, z }).d < 1.2)) continue;
      if (lamps.some((other) => Math.hypot(other.x - x, other.z - z) < 1.8)) continue;
      if (CITY.scenery.town && obstacles.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 0.8)) continue;
      const clearance = { x, z, r: 0.85 };
      lamps.push(clearance);
      obstacles.push(clearance);
      solids.push({ x, z, r: 0.28 });
    }
    const positions = (y: number) => lamps.map(({ x, z }) => new three.Matrix4().makeTranslation(x, y, z));
    const posts = kit.instances(new CylinderGeometry(0.07, 0.1, 2.4, 8), OUTDOORS.post, positions(1.2));
    posts.name = "city-lamp";
    posts.castShadow = true;
    kit.instances(new SphereGeometry(0.2, 8, 6), "#f5f3ff", positions(2.5), true).name = "city-lamp-bulb";
  }

  return { roads, surface, ROAD, RIVER, updateDistricts };
}
