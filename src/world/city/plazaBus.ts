import type { CityKit } from "./cityKit";
import type { cityTraffic } from "./cityTraffic";

type Line = NonNullable<ReturnType<typeof cityTraffic>["bus"]>;

/** Accept only movement already cleared by the signals and crowd. */
export function plazaBus(line: Line) {
  let index = 0;
  let angle = line.stops[0].angle;
  let remaining = 3;
  return {
    get stoppedAt() { return remaining > 0 ? line.stops[index] : null; },
    get angle() { return angle; },
    advance(dt: number, clearedAngle: number) {
      if (remaining > 0) {
        remaining -= dt;
        return angle;
      }
      const next = (index + 1) % line.stops.length;
      const target = line.stops[next].angle + (next === 0 ? 2 * Math.PI : 0);
      if (clearedAngle < target) {
        angle = clearedAngle;
        return angle;
      }
      index = next;
      remaining = 3;
      angle = line.stops[index].angle;
      return angle;
    },
  };
}

export function buildBus({ group, add }: CityKit, three: typeof import("three")) {
  const bus = group(0, 0, 0);
  bus.name = "plaza-bus";
  const yellow = "#ffb422";
  add(bus, new three.BoxGeometry(.72, .42, 1.62), yellow, 0, .36);
  add(bus, new three.BoxGeometry(.69, .38, 1.56), "#214663", 0, .76);
  add(bus, new three.BoxGeometry(.75, .1, 1.65), "#fff6da", 0, 1);
  for (const z of [-.74, -.25, .25, .74]) {
    add(bus, new three.BoxGeometry(.71, .4, .06), yellow, 0, .76, z);
  }
  for (const x of [-.34, .34]) {
    for (const z of [-.52, .52]) {
      add(bus, new three.CylinderGeometry(.16, .16, .1, 12), "#172437", x, .16, z).rotation.z = Math.PI / 2;
    }
    add(bus, new three.BoxGeometry(.13, .1, .04), "#fffbe0", x * .7, .34, .81);
  }
  return bus;
}
