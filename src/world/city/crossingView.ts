import type { Color, InstancedMesh } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { closest } from "../../skills/kit/world3d/activities/route";
import type { Roads } from "../../skills/kit/world3d/activities/roads";
import type { CityKit } from "./cityKit";
import type { CrossingSignals } from "./crossingSignals";

/** A little man, `step` apart at the feet. About 0.3 high, his middle at the origin, facing +z. */
function figure(three: typeof import("three"), step: number) {
  const limb = (x: number, y: number, long: number, thick: number, turn = 0) =>
    new three.BoxGeometry(thick, long, 0.03).rotateZ(turn).translate(x, y, 0);
  const parts = [
    new three.SphereGeometry(0.04, 10, 8).scale(1, 1, 0.5).translate(0, 0.12, 0),
    limb(0, 0.02, 0.12, 0.08),
    ...[-1, 1].flatMap((s) => [limb(s * (0.02 + step / 2), -0.085, 0.13, 0.035, s * step * 5), limb(s * (0.055 + step / 3), 0.025, 0.11, 0.025, s * step * 6)]),
  ];
  const whole = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return whole;
}

/**
 * A traffic light beside each zebra crossing (the stripes are drawn with the
 * streets, townBlocks). Along the road it shows cars their colour; towards the
 * kerbs a man: red and standing, or green and walking (he blinks when it is too
 * late to start). Place and shape mark what is on, not the colour alone.
 */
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
  /** The two faces of each light that look along the road (`along`), or across it to the kerbs. */
  const faces = (along: boolean, y: number, out: number) => poles.flatMap((pole, i) => [0, 1].map((back) =>
    pole.clone().multiply(new three.Matrix4().makeRotationY(lights[i].yaw + (along ? 0 : Math.PI / 2) + back * Math.PI)).multiply(new three.Matrix4().makeTranslation(0, y, out))));
  const lamp = new three.SphereGeometry(0.165, 10, 8);
  const lamps = {
    carStop: instances(lamp, "#ffffff", faces(true, 2.62, 0.24)),
    carGo: instances(lamp, "#ffffff", faces(true, 2.2, 0.24)),
    stand: instances(figure(three, 0), "#ffffff", faces(false, 2.62, 0.26)),
    walk: instances(figure(three, 0.08), "#ffffff", faces(false, 2.2, 0.26)),
  };
  lamps.carStop.name = "city-traffic-lights";
  lamps.walk.name = "city-walk-lights";
  const off = new three.Color("#374258"), red = new three.Color("#ff334d"), green = new three.Color("#19e594");
  const previous: string[] = [];
  const draw = () => {
    lights.forEach((light, i) => {
      const cars = light.phase === "drive", people = light.phase === "walk";
      const man = people && (light.open || light.time % 0.6 < 0.35);
      const now = `${cars}${people}${man}`;
      if (previous[i] === now) return;
      previous[i] = now;
      const paint = (mesh: InstancedMesh, on: boolean, colour: Color) => {
        for (const side of [0, 1]) mesh.setColorAt(i * 2 + side, on ? colour : off);
        mesh.instanceColor!.needsUpdate = true;
      };
      paint(lamps.carStop, !cars, red);
      paint(lamps.carGo, cars, green);
      paint(lamps.stand, !people, red);
      paint(lamps.walk, man, green);
    });
  };
  draw();
  return draw;
}
