import { closest } from "../../skills/kit/world3d/activities/route";
import type { Roads } from "../../skills/kit/world3d/activities/roads";
import type { CityKit } from "./cityKit";
import type { CrossingSignals } from "./crossingSignals";

/** A traffic light beside each zebra crossing (the stripes are drawn with the
 * streets, townBlocks). Position as well as colour marks the active lens. */
export function crossingView(kit: CityKit, roads: Roads, lights: CrossingSignals["lights"], width: number) {
  if (!lights.length) return () => {};
  const { three, instances } = kit;
  const edge = width / 2 + 0.4;
  // Prefer the kerb beside the stripes, but keep poles out of walkways and away from lamps.
  const poles = lights.map(({ at, along }) => {
    const choices = [2.2, -2.2, 2.8, -2.8].flatMap(by => [edge, -edge].map(out =>
      new three.Vector3(at.x + along.x * by - along.z * out, 0, at.z + along.z * by + along.x * out)));
    const spot = choices.find(point =>
      !roads.hazards?.some(h => Math.hypot(point.x - h.x, point.z - h.z) < 1) &&
        !roads.links.some(([a, b]) => closest(roads.points[a], roads.points[b], point).d < 1.2)) ?? choices[0];
    return new three.Matrix4().setPosition(spot);
  });
  const raised = (height: number) => poles.map(p => p.clone().multiply(new three.Matrix4().makeTranslation(0, height, 0)));
  instances(new three.CylinderGeometry(0.07, 0.1, 2.1, 8), "#38445d", raised(1.05));
  instances(new three.BoxGeometry(0.5, 0.94, 0.5), "#172038", raised(2.4));
  const lenses = poles.flatMap(pole => [2.62, 2.2].flatMap(y =>
    [[0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]].map(([x, z]) =>
      pole.clone().multiply(new three.Matrix4().makeTranslation(x, y, z)))));
  const bulbs = instances(new three.SphereGeometry(0.165, 10, 8), "#ffffff", lenses);
  bulbs.name = "city-traffic-lights";
  const off = new three.Color("#374258"), red = new three.Color("#ff334d"), green = new three.Color("#19e594");
  const previous: boolean[] = [];
  function draw() {
    lights.forEach((light, i) => {
      const stop = light.phase !== "drive";
      if (previous[i] === stop) return;
      previous[i] = stop;
      for (let side = 0; side < 4; side++) {
        bulbs.setColorAt(i * 8 + side, stop ? red : off);
        bulbs.setColorAt(i * 8 + 4 + side, stop ? off : green);
      }
      bulbs.instanceColor!.needsUpdate = true;
    });
  }
  draw();
  return draw;
}
