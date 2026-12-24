import { HOME_SIZE } from "./townHomes";
import { createRoads, roadRoute, type RoadPoint } from "../../skills/kit/world3d/activities/roads";
import { planRoute } from "../../skills/kit/world3d/activities/route";
import { blocksPath, footprint, frontPoint, orientation } from "./buildingGeometry";
import type { CityLayout } from "./cityLayout";
import { citySurface } from "./citySurface";
import { riverRoads } from "./riverRoads";

type Paving = { kind: "sidewalk" | "crossing"; points: readonly RoadPoint[] };
const gap = (a: RoadPoint, b: RoadPoint) => Math.hypot(a.x - b.x, a.z - b.z);

export function cityStreets(city: CityLayout) {
  const { streets, plaza, ring, spokes } = city.paths;
  const surface = citySurface(city);
  const roads = createRoads();
  const paving: Paving[] = [];
  const blockers = city.buildings.flatMap(b => {
    const box = footprint(b, orientation(b, plaza));
    return box ? [blocksPath(box)] : [];
  });
  const town = city.scenery.town;
  for (const [x, z, w, d] of town?.blocks ?? []) blockers.push(blocksPath({ x, z, w, d, yaw: 0 }));
  for (const { x, z } of town?.homes ?? []) blockers.push(blocksPath({ x, z, ...HOME_SIZE, yaw: 0 }));
  roads.allows = (a, b) => surface.allows(a, b) && !blockers.some(blocked => blocked(a, b));
  roads.height = surface.height;

  const nodes = new Map<string, number>();
  function node(p: RoadPoint) {
    const key = `${p.x},${p.z}`;
    if (!nodes.has(key)) nodes.set(key, roads.point(p));
    return nodes.get(key)!;
  }
  function street(line: Paving) {
    if (line.points.length < 2) throw new Error("Street needs at least two points");
    roads.line(...line.points.map(node));
    paving.push(line);
  }

  const doors = city.buildings.map(building => {
    const yaw = orientation(building, plaza);
    const at = (d: number) => frontPoint(building, yaw, d);
    return { building, end: at(spokes.approachOffset), stop: at(building.entrance.stop), pavingEnd: at(spokes.pavingOffset) };
  });

  if (streets.kind === "network") {
    streets.lines.forEach(street);
    const junctions = roads.points.slice();
    for (const { end, pavingEnd } of doors) {
      const candidates = junctions.filter(p => roads.allows!(p, end));
      if (!candidates.length) throw new Error("No safe door connection");
      const start = candidates.reduce((a, b) => gap(a, end) < gap(b, end) ? a : b);
      street({ kind: "sidewalk", points: [start, end] });
      paving.push({ kind: "sidewalk", points: [end, pavingEnd] });
    }
  } else {
    const circle = (a: number, r: number) => ({ x: plaza.x + Math.cos(a) * r, z: plaza.z + Math.sin(a) * r });
    const angles = new Set(Array.from({ length: 24 }, (_, i) => i * Math.PI / 12));
    const connect = (end: RoadPoint, bends: RoadPoint[]) => {
      const angle = (Math.atan2(end.z - plaza.z, end.x - plaza.x) + 2 * Math.PI) % (2 * Math.PI);
      angles.add(angle);
      roads.line(node(circle(angle, ring.walkRadius)), node(circle(angle, ring.r + ring.w + 0.5)), ...bends.map(node), node(end));
    };
    for (const { building, end, pavingEnd } of doors) {
      const angle = Math.atan2(end.z - plaza.z, end.x - plaza.x);
      const start = circle(angle, ring.r + ring.w);
      const others = city.buildings.filter(b => b !== building).map(b => ({
        ...b.at, r: Math.hypot(b.size.w, b.size.d) / 2 + 1.6,
      }));
      const bends = planRoute(start, pavingEnd, others).slice(0, -1);
      connect(end, bends);
      paving.push({ kind: "sidewalk", points: [start, ...bends, pavingEnd] });
    }
    connect(city.spawns.entrance, []);
    const loop = [...angles].sort((a, b) => a - b).map(a => node(circle(a, ring.walkRadius)));
    roads.line(...loop, loop[0]);
  }
  const waterfront = riverRoads(roads, city, surface);
  if (town) {
    const destination = town.lookout;
    const bank = roads.points.filter(p => p.x >= surface.east).sort((a, b) => gap(a, destination) - gap(b, destination))[0];
    roads.link(roads.points.indexOf(bank), roads.point(destination));
    waterfront.push([bank, destination]);
  }
  for (const [a, b] of roads.links) {
    if (!roads.allows(roads.points[a], roads.points[b])) throw new Error(`Unsafe street link ${a}–${b}`);
  }
  const home = doors.find(d => d.building.activity === "home")?.stop;
  for (const { building, stop } of doors) {
    if (!home || !roadRoute(roads, home, stop).length) throw new Error(`Unreachable door: ${building.id}`);
  }
  return { roads, surface, paving, waterfront };
}
