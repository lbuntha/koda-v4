import type { RoadPoint as Point } from "../../skills/kit/world3d/activities/roads";
import { crossingGeometry, type CityLayout } from "./cityLayout";

// The largest walker has a 0.4 m radius. Allow for the inside face of each rail.
const clearance = 0.45;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(x, hi));

export function citySurface({ terrain, bounds }: CityLayout) {
  const { water, banks, crossings } = crossingGeometry(terrain);
  const west = water.minX - terrain.river.setback;
  const east = water.maxX + terrain.river.setback;
  const inside = (p: Point) => p.x >= bounds.minX && p.x <= bounds.maxX && p.z >= bounds.minZ && p.z <= bounds.maxZ;
  // The bends translate each horizontal slice. Bridges sit on straight sections.
  const bends = terrain.river.bends ?? [];
  for (const [i, bend] of bends.entries()) {
    if (!(bend.z > (bends[i - 1]?.z ?? water.minZ) && bend.z < water.maxZ &&
      west + bend.offset > bounds.minX + 1 && east + bend.offset < bounds.maxX - 1)) {
      throw new Error("Invalid river bend");
    }
  }
  function offset(z: number) {
    if (!bends.length) return 0;
    if (z <= bends[0].z) return bends[0].offset;
    for (let i = 1; i < bends.length; i++) {
      const a = bends[i - 1], b = bends[i];
      if (z <= b.z) return a.offset + (b.offset - a.offset) * (z - a.z) / (b.z - a.z);
    }
    return bends[bends.length - 1].offset;
  }
  const local = (p: Point) => bends.length ? { x: p.x - offset(p.z), z: p.z } : p;
  const lane = (z: number) => crossings.find(({ deck }) => z >= deck.minZ + clearance && z <= deck.maxZ - clearance);

  if (!(west > bounds.minX && east < bounds.maxX && terrain.river.setback >= clearance &&
      water.minZ <= bounds.minZ && water.maxZ >= bounds.maxZ && terrain.river.w > 0)) {
    throw new Error("Invalid river boundaries");
  }
  for (const c of crossings) {
    if (!(c.rampLength > 0 && c.overhang >= terrain.river.bankWidth && c.surfaceY > 0 &&
        c.railInset >= 0 && c.deck.maxZ - c.deck.minZ > 2 * clearance &&
        offset(c.deck.minZ) === offset(c.deck.maxZ) && !bends.some(b => b.z > c.deck.minZ && b.z < c.deck.maxZ) &&
        c.deck.minZ > bounds.minZ && c.deck.maxZ < bounds.maxZ &&
        Math.abs(c.westApproach - west) < 1e-6 && Math.abs(c.eastApproach - east) < 1e-6)) {
      throw new Error(`Invalid bridge approaches: ${c.id}`);
    }
  }

  // Clip to the protected river strip. Both ends must fit the same convex lane.
  function straight(a: Point, b: Point): boolean {
    if (Math.max(a.x, b.x) <= west || Math.min(a.x, b.x) >= east) return true;
    const zAt = (p: Point) => {
      if (p.x >= west && p.x <= east) return p.z;
      return a.z + (b.z - a.z) * ((clamp(p.x, west, east) - a.x) / (b.x - a.x));
    };
    const bridge = lane(zAt(a));
    return !!bridge && bridge === lane(zAt(b));
  }

  function allows(a: Point, b: Point): boolean {
    if (!inside(a) || !inside(b)) return false;
    if (!bends.length) return straight(a, b);
    if (a.z > b.z) return allows(b, a);
    let prior = local(a);
    for (const { z } of bends) {
      if (z <= a.z || z >= b.z) continue;
      const next = local({ x: a.x + (b.x - a.x) * (z - a.z) / (b.z - a.z), z });
      if (!straight(prior, next)) return false;
      prior = next;
    }
    return straight(prior, local(b));
  }

  function height(point: Point) {
    const p = local(point);
    if (p.x <= west || p.x >= east) return 0;
    const bridge = lane(p.z);
    return bridge ? bridge.surfaceY * Math.min(1, (p.x - west) / bridge.rampLength, (east - p.x) / bridge.rampLength) : 0;
  }

  function recover(p: Point, from: Point) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) return { x: from.x, z: from.z, y: height(from) };
    const z = clamp(p.z, bounds.minZ, bounds.maxZ);
    let x = clamp(p.x, bounds.minX, bounds.maxX) - offset(z);
    const start = local(from);
    if (x > west && x < east && !lane(z)) x = start.x <= terrain.river.x ? west : east;
    if (!crossings.length && (start.x <= west) !== (x <= west)) x = start.x <= west ? west : east;
    x += offset(z);
    return { x, z, y: height({ x, z }) };
  }

  function step(from: Point, to: Point) {
    if (allows(from, to)) return { x: to.x, z: to.z, y: height(to) };
    // Slide along the rail or bank. A large time step cannot skip across water.
    const bridge = lane(from.z);
    if (bridge && local(from).x >= west && local(from).x <= east) {
      const z = clamp(to.z, bridge.deck.minZ + clearance, bridge.deck.maxZ - clearance);
      const x = clamp(to.x, bounds.minX, bounds.maxX);
      return { x, z, y: height({ x, z }) };
    }
    const z = clamp(to.z, bounds.minZ, bounds.maxZ);
    const x = local(from).x <= west ? clamp(to.x, bounds.minX, west + offset(z)) : clamp(to.x, east + offset(z), bounds.maxX);
    return allows(from, { x, z }) ? { x, z, y: 0 } : { x: from.x, z: from.z, y: height(from) };
  }

  const lookAhead = (at: Point) => local(at).x >= west && local(at).x <= east ? 3.6 : 2.4;
  return { offset, bends, lookAhead, west, east, banks, crossings, allows, height, recover, step };
}
