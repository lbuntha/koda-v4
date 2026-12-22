import type { RoadPoint } from "../../skills/kit/world3d/activities/roads";
import type { Steering } from "../../skills/kit/world3d/avatar/actor";
import { crossingPriority, type cityTraffic } from "./cityTraffic";

type Crossing = ReturnType<typeof cityTraffic>["crossings"][number];
const turn = 2 * Math.PI;
const stopLine = 1.85;
const clearance = 1.55;
const wait = { sideX: 0, sideZ: 0, keep: 0 };
const near = (a: RoadPoint, b: RoadPoint, radius: number) =>
  (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < radius ** 2;

/** Each approach renews its request while walking. Redirects and disappearing
 * actors stop renewing, so they cannot strand cars at an empty crossing. */
export function crossingSignals(crossings: readonly Crossing[], radius: number) {
  // Use the same boundary for the car's straight-line distance and arc travel.
  const clearArc = 2 * radius * Math.asin(clearance / (2 * radius));
  // Adjacent spokes share one signal and the same stop line.
  const approaches: Crossing[] = [];
  for (const c of crossings) {
    if (!approaches.some(a => near(a.at, c.at, 1.7))) approaches.push(c);
  }
  const lights = approaches.map(c => ({
    ...c, request: 0, walkTime: 0, phase: crossingPriority(0, 0, false),
  }));

  function update(dt: number, walkers: readonly RoadPoint[], cars: readonly RoadPoint[]) {
    for (const light of lights) {
      const occupied = walkers.some(p => near(p, light.at, 1.25));
      const clearing = (occupied || light.request > 0) && cars.some(p => near(p, light.at, clearance));
      light.walkTime = Math.max(0, light.walkTime - dt);
      if (light.request > 0 && !clearing && !light.walkTime) light.walkTime = 2;
      light.phase = crossingPriority(+occupied, +clearing, light.walkTime > 0 || light.request > 0);
      light.request = Math.max(0, light.request - dt);
    }
  }

  function steer(avoid: Steering): Steering {
    return (at, heading) => {
      let blocked = false;
      for (const light of lights) {
        if (!near(at, light.at, 2.8) || near(at, light.at, 1.25)) continue;
        const dx = light.at.x - at.x, dz = light.at.z - at.z;
        if (dx * heading.x + dz * heading.z <= 0 || Math.abs(dx * heading.z - dz * heading.x) > 1.15) continue;
        light.request = 0.3;
        if (light.phase !== "walk") blocked = true;
      }
      return blocked ? wait : avoid(at, heading);
    };
  }

  // Clamp the actual arc travelled, even when a slow frame would skip a line.
  function advance(angle: number, delta: number) {
    for (const light of lights) {
      if (light.phase === "drive") continue;
      const ahead = ((light.angle - angle % turn + turn) % turn) * radius;
      if (ahead <= clearArc) continue; // Already committed. Clear the stripes.
      delta = Math.min(delta, Math.max(0, ahead - stopLine) / radius);
    }
    return angle + delta;
  }

  return { lights, update, steer, advance };
}
