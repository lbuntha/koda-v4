import type { CityKit } from "./cityKit";
import type { CityTraffic } from "./cityTraffic";

export type BusLine = NonNullable<CityTraffic["bus"]>;
/** Seconds the doors stay open. */
const STAY = 3;

/** One bus on the line, from its `first` stop on. It accepts only movement already cleared by the signals and crowd. */
export function cityBus(line: BusLine, first = 0) {
  let index = first % line.stops.length;
  let s = line.stops[index].s;
  let remaining = STAY;
  return {
    get stoppedAt() { return remaining > 0 ? line.stops[index] : null; },
    get s() { return s; },
    advance(dt: number, cleared: number) {
      if (remaining > 0) {
        remaining -= dt;
        return s;
      }
      const next = (index + 1) % line.stops.length;
      const target = line.stops[next].s + (next === 0 ? line.length : 0);
      if (cleared < target) return (s = cleared);
      index = next;
      remaining = STAY;
      return (s = line.stops[index].s);
    },
  };
}

/** Painted stops leave the kerb clear for walkers. One shared halo marks the
 * boarding point, then the exit, without adding a mesh per frame. */
export function paintBusStops({ three, instances, root, mat }: CityKit, line: BusLine) {
  const pads = line.stops.map(({ wait }) =>
    new three.Matrix4().makeTranslation(wait.x, .07, wait.z));
  instances(new three.CylinderGeometry(.69, .69, .02, 32), "#4c1d95", pads).name = "city-bus-stops";
  const paint = (x: number, z: number, w: number, h: number) =>
    new three.Matrix4().makeScale(w, .01, h).setPosition(x, 0, z);
  const tiles = (parts: ReturnType<typeof paint>[], y: number) =>
    pads.flatMap(p => parts.map(part => p.clone().multiply(new three.Matrix4().makeTranslation(0, y, 0)).multiply(part)));
  instances(new three.BoxGeometry(), "#ffffff", tiles([
    paint(0, -.04, .73, .72), paint(-.23, .37, .14, .14), paint(.23, .37, .14, .14),
  ], .02));
  instances(new three.BoxGeometry(), "#4c1d95", tiles([
    paint(0, -.14, .58, .31), paint(-.22, .17, .1, .1), paint(.22, .17, .1, .1),
  ], .033));
  const halo = new three.Mesh(new three.RingGeometry(.72, .9, 40), mat("#c084fc", true));
  halo.name = "city-bus-target";
  halo.rotation.x = -Math.PI / 2;
  halo.visible = false;
  root.add(halo);
  return (stop?: BusLine["stops"][number]) => {
    halo.visible = !!stop;
    if (stop) halo.position.set(stop.wait.x, .095, stop.wait.z);
  };
}
