import type { Object3D } from "three";

/**
 * Drag a thing to a place, made for small hands: any Koda World place with
 * places to put things (a room's furniture, a shop's shelves, a city plot)
 * uses it. The thing lifts and follows the finger smoothly; the nearest place
 * it fits pulls it in like a magnet (it glides over that place before the
 * finger gets there), a dotted line shows where it is going, and letting go
 * anywhere puts it in that place. Never "missed": the nearest fitting place
 * always wins. Data in (the thing, where it may go), no scene of its own.
 */
export interface PlacerPlace {
  id: string;
  at: { x: number; z: number };
}

export interface Placer {
  /** Pick `thing` up: it may go to any of `places` (its own place included, to put it back). */
  begin(thing: Object3D, places: readonly PlacerPlace[]): void;
  /** The finger is over this point on the floor. */
  drag(at: { x: number; z: number }): void;
  /** The place it is heading for now (null before the first drag). */
  target(): string | null;
  /** Let go: the place it goes to (the nearest it fits), or null when nothing was picked up. */
  end(): string | null;
  /** Being dragged now. */
  active(): boolean;
  update(dt: number): void;
  dispose(): void;
}

/** How high a dragged thing floats, and how close a place must be to pull it in (metres). */
const HOLD = 0.45;
const MAGNET = 0.9;
/** How quickly it catches up with the finger (per second): high enough to feel attached, low enough to glide. */
const FOLLOW = 14;

export function createPlacer(three: typeof import("three"), parent: Object3D, opts: { motion: boolean; color?: string }): Placer {
  const color = opts.color ?? "#7c3aed";
  /* The guide: a dotted line from the thing down to its place. */
  const geometry = new three.BufferGeometry().setFromPoints([new three.Vector3(), new three.Vector3()]);
  const material = new three.LineDashedMaterial({ color, dashSize: 0.12, gapSize: 0.08, depthTest: false, transparent: true, opacity: 0.9 });
  const line = new three.Line(geometry, material);
  line.renderOrder = 11;
  line.visible = false;
  parent.add(line);

  let thing: Object3D | null = null;
  let places: readonly PlacerPlace[] = [];
  let finger: { x: number; z: number } | null = null;
  let heading: PlacerPlace | null = null;

  const nearest = (at: { x: number; z: number }) => {
    let best: PlacerPlace | null = null;
    let d = Infinity;
    for (const p of places) {
      const dist = Math.hypot(p.at.x - at.x, p.at.z - at.z);
      if (dist < d) [best, d] = [p, dist];
    }
    return { place: best, distance: d };
  };

  return {
    begin(next, ok) {
      thing = next;
      places = ok;
      finger = null;
      heading = nearest({ x: next.position.x, z: next.position.z }).place;
    },
    drag(at) {
      if (!thing) return;
      finger = at;
      heading = nearest(at).place ?? heading;
    },
    target: () => heading?.id ?? null,
    end() {
      if (!thing) return null;
      const to = finger ? nearest(finger).place : heading;
      thing = null;
      finger = null;
      line.visible = false;
      return to?.id ?? null;
    },
    active: () => thing !== null,
    update(dt) {
      if (!thing || !finger) return;
      /* Near a place, it is pulled over that place; elsewhere it follows the finger. */
      const { place, distance } = nearest(finger);
      const goal = place && distance < MAGNET ? place.at : finger;
      const k = opts.motion ? 1 - Math.exp(-FOLLOW * dt) : 1;
      thing.position.x += (goal.x - thing.position.x) * k;
      thing.position.z += (goal.z - thing.position.z) * k;
      thing.position.y += (HOLD - thing.position.y) * k;
      if (heading) {
        const pos = geometry.attributes.position as import("three").BufferAttribute;
        pos.setXYZ(0, thing.position.x, thing.position.y, thing.position.z);
        pos.setXYZ(1, heading.at.x, 0.05, heading.at.z);
        pos.needsUpdate = true;
        line.computeLineDistances();
        line.visible = true;
      }
    },
    dispose() {
      line.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
