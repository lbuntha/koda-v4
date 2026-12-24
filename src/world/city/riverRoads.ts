import type { createRoads, RoadPoint } from "../../skills/kit/world3d/activities/roads";
import type { CityLayout } from "./cityLayout";
import type { citySurface } from "./citySurface";

export function riverRoads(roads: ReturnType<typeof createRoads>, city: CityLayout, surface: ReturnType<typeof citySurface>) {
  const paths: RoadPoint[][] = [];
  const { west, east, crossings } = surface;
  const offsets = new Set(crossings.map(c => c.z));
  const { minZ, maxZ } = city.bounds;
  for (const bend of surface.bends) if (bend.z > minZ && bend.z < maxZ) offsets.add(bend.z);
  for (let z = minZ + 2; z <= maxZ - 2; z += 10) offsets.add(z);
  const levels = [...offsets].sort((a, b) => a - b);
  const mainland = roads.points.slice();
  const shore = (x: number) => {
    const line = levels.map(z => ({ x: x + surface.offset(z), z }));
    paths.push(line);
    const nodes = line.map(p => roads.point(p));
    roads.line(...nodes);
    return nodes;
  };
  const left = shore(west - 1);
  const right = shore(east + 1);
  for (const c of crossings) {
    const i = levels.indexOf(c.z);
    const at = (x: number) => roads.point({ x: x + surface.offset(c.z), z: c.z });
    const a = at(west), b = at(east);
    roads.line(left[i], a, at(c.deck.minX), at(c.deck.maxX), b, right[i]);
    paths.push([roads.points[left[i]], roads.points[a]], [roads.points[b], roads.points[right[i]]]);
  }
  /* Streets on the far bank begin at the foot of a bridge: join them to it. */
  const farStreets = mainland.filter(p => p.x >= east + surface.offset(p.z));
  for (const c of crossings) {
    const foot = right[levels.indexOf(c.z)];
    const start = farStreets.find(p => Math.hypot(p.x - roads.points[foot].x, p.z - roads.points[foot].z) < 1.5);
    if (start) roads.link(mainland.indexOf(start), foot);
  }
  // Provide a separate mainland connection for each crossing.
  const connections = crossings.length ? crossings.map(c => levels.indexOf(c.z)) : [Math.floor(levels.length / 2)];
  for (const i of connections) {
    const junction = roads.points[left[i]];
    const distance = (p: RoadPoint) => Math.hypot(junction.x - p.x, junction.z - p.z);
    const candidates = mainland.filter(p => p.x <= west + surface.offset(p.z) && (!roads.allows || roads.allows(p, junction)));
    if (!candidates.length) throw new Error("Unreachable promenade");
    const start = candidates.reduce((best, p) => distance(p) < distance(best) ? p : best);
    roads.link(mainland.indexOf(start), left[i]);
    paths.push([start, junction]);
  }
  return paths;
}
