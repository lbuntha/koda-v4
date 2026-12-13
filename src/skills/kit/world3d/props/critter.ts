import type { Group, Object3D } from "three";
import type { Outdoor } from "../scenery";

export interface CritterSpec {
  /** Long = a bunny, round = a bear or mouse, pointed = a cat or fox. */
  ears?: "long" | "round" | "pointed";
  fur?: string;
  /** Muzzle, tummy and tail. */
  pale?: string;
  /** Inside the ears, and the nose. */
  blush?: string;
  /** The scarf says which team it is in. */
  scarf?: string;
}

export interface Critter {
  /** Feet at the origin, facing +z. Move, turn and scale this one (reactions). */
  root: Group;
  /** The animal itself: put always-on motions (breathe, sway) here, so they never fight a reaction. */
  body: Object3D;
}

/** How tall a critter is without its ears. */
export const CRITTER_HEIGHT = 0.68;

/**
 * A small animal friend to count, share or seat: big head, stubby body, a scarf
 * in its team's colour. All critters are the same size, so how many there are is
 * the only thing that differs between two groups.
 */
export function buildCritter(three: typeof import("three"), add: Outdoor["add"], spec: CritterSpec = {}): Critter {
  const { ears = "long", fur = "#f4eef6", pale = "#ffffff", blush = "#f29bb8", scarf = "#e0567f" } = spec;
  const { SphereGeometry, CapsuleGeometry, ConeGeometry, TorusGeometry, Group } = three;
  const root = new Group();
  const body = new Group();
  root.add(body);
  add(body, new SphereGeometry(0.21, 14, 10), fur, 0, 0.21, 0).scale.set(1, 1.02, 0.92);
  add(body, new SphereGeometry(0.14, 12, 8), pale, 0, 0.2, 0.1);
  add(body, new SphereGeometry(0.075, 8, 6), pale, 0, 0.14, -0.21);
  for (const x of [-1, 1]) {
    add(body, new SphereGeometry(0.075, 8, 6), fur, x * 0.11, 0.05, 0.12).scale.set(1, 0.7, 1.5);
    add(body, new SphereGeometry(0.055, 8, 6), fur, x * 0.17, 0.27, 0.12);
  }
  const collar = add(body, new TorusGeometry(0.15, 0.05, 8, 18), scarf, 0, 0.385, 0);
  collar.rotation.x = Math.PI / 2;
  add(body, new ConeGeometry(0.06, 0.2, 6), scarf, 0.1, 0.3, 0.19).rotation.set(0.25, 0, Math.PI + 0.2);

  const head = new Group();
  head.position.set(0, 0.52, 0.02);
  body.add(head);
  add(head, new SphereGeometry(0.2, 16, 12), fur).scale.set(1.08, 0.95, 1);
  add(head, new SphereGeometry(0.09, 10, 8), pale, 0, -0.05, 0.14).scale.set(1.25, 0.8, 1);
  add(head, new SphereGeometry(0.028, 8, 6), blush, 0, -0.015, 0.225);
  for (const x of [-1, 1]) {
    const eye = add(head, new SphereGeometry(0.032, 10, 8), "#2b2140", x * 0.085, 0.035, 0.175);
    eye.castShadow = false;
    add(head, new SphereGeometry(0.011, 6, 5), "#ffffff", x * 0.085 + 0.01, 0.048, 0.204).castShadow = false;
    const ear = new Group();
    if (ears === "long") {
      ear.position.set(x * 0.085, 0.16, -0.02);
      ear.rotation.z = -x * 0.16;
      add(ear, new CapsuleGeometry(0.05, 0.2, 4, 8), fur, 0, 0.13, 0);
      add(ear, new CapsuleGeometry(0.026, 0.15, 3, 6), blush, 0, 0.13, 0.033);
    } else if (ears === "round") {
      ear.position.set(x * 0.15, 0.14, -0.02);
      add(ear, new SphereGeometry(0.075, 10, 8), fur);
      add(ear, new SphereGeometry(0.045, 8, 6), blush, 0, 0, 0.045);
    } else {
      ear.position.set(x * 0.12, 0.2, -0.01);
      ear.rotation.z = -x * 0.22;
      add(ear, new ConeGeometry(0.075, 0.16, 5), fur);
      add(ear, new ConeGeometry(0.04, 0.1, 5), blush, 0, -0.01, 0.035);
    }
    head.add(ear);
  }
  return { root, body };
}
