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

/** Painted stops leave the kerb clear for walkers. One shared halo marks the
 * boarding point, then the exit, without adding a mesh per frame. */
export function paintBusStops({ three, instances, root, mat }: CityKit, line: Line) {
  const pads = line.stops.map(({ wait }) =>
    new three.Matrix4().makeTranslation(wait.x, .12, wait.z));
  instances(new three.CylinderGeometry(.69, .69, .02, 32), "#143560", pads).name = "plaza-bus-stops";
  const paint = (x: number, z: number, w: number, h: number) =>
    new three.Matrix4().makeScale(w, .01, h).setPosition(x, 0, z);
  const tiles = (parts: ReturnType<typeof paint>[], y: number) =>
    pads.flatMap(p => parts.map(part => p.clone().multiply(new three.Matrix4().makeTranslation(0, y, 0)).multiply(part)));
  instances(new three.BoxGeometry(), "#ffbf30", tiles([
    paint(0, -.04, .73, .72), paint(-.23, .37, .14, .14), paint(.23, .37, .14, .14),
  ], .02));
  instances(new three.BoxGeometry(), "#143560", tiles([
    paint(0, -.14, .58, .31), paint(-.22, .17, .1, .1), paint(.22, .17, .1, .1),
  ], .033));
  const halo = new three.Mesh(new three.RingGeometry(.72, .9, 40), mat("#ffdc54", true));
  halo.name = "plaza-bus-target";
  halo.rotation.x = -Math.PI / 2;
  halo.visible = false;
  root.add(halo);
  return (stop?: Line["stops"][number]) => {
    halo.visible = !!stop;
    if (stop) halo.position.set(stop.wait.x, .145, stop.wait.z);
  };
}
