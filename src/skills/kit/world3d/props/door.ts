import type { Group, Object3D } from "three";
import { springStep, type Vec3 } from "../physics";

export interface DoorSpec {
  width?: number;
  height?: number;
  /** The door leaf. */
  color?: string;
  /** The frame round it. */
  frame?: string;
  knob?: string;
  /** Which side the hinge is on, seen from the front (the side Koda comes from). */
  hinge?: "left" | "right";
  /** A new opening or closing swing has begun. */
  onSwing?(open: boolean): void;
}

/**
 * A door that opens: a frame and a leaf on a hinge. It faces +z (its front, where
 * Koda walks up) and swings away from Koda, toward −z, with a little bounce.
 * Origin at the floor in the middle of the doorway. Move it with `door.root`.
 */
export interface Door {
  root: Group;
  /** Swing open; resolves once it is open wide enough to walk through. */
  open(): Promise<void>;
  /** Swing shut; resolves when it is closed. */
  close(): Promise<void>;
  /** 0 shut … 1 open. */
  readonly openness: number;
  /** Where to stand `distance` in front of the doorway (front side), in `space` (default the door's parent). */
  approach(distance: number, space?: Object3D): Vec3;
  /** A spot `distance` through the doorway, on the far side. */
  beyond(distance: number, space?: Object3D): Vec3;
  /** Which way Koda faces to walk through it (yaw in the door's parent space). */
  readonly inward: number;
  /**
   * Take a turn through the doorway, first come first served: resolves when it
   * is `who`'s turn (at once if nobody is ahead). Give the turn back with release.
   */
  claim(who: string): Promise<void>;
  /** Done with the doorway (or gave up): the next in line goes. */
  release(who: string): void;
  /** How many are ahead of `who` in the line (0: its turn; -1: not in line). */
  ahead(who: string): number;
  update(dt: number): void;
}

const OPEN_ANGLE = 1.45;

/**
 * A door that fits this Koda: wide and tall enough for the whole body (ears,
 * hats, tails), with room to spare, so Koda never squeezes through.
 */
export function doorSizeFor(three: typeof import("three"), body: Object3D, least = { width: 0.9, height: 1.8 }): { width: number; height: number } {
  body.updateWorldMatrix(true, true);
  const size = new three.Box3().setFromObject(body).getSize(new three.Vector3());
  const ok = (n: number) => Number.isFinite(n) && n > 0;
  return {
    width: Math.max(least.width, ok(size.x) ? Math.max(size.x, size.z) * 1.35 : 0),
    height: Math.max(least.height, ok(size.y) ? size.y * 1.2 : 0),
  };
}

export function buildDoor(three: typeof import("three"), spec: DoorSpec = {}, motion = true): Door {
  const { width = 0.9, height = 1.8, color = "#c08a55", frame = "#ffffff", knob = "#f9a8c9", hinge = "left", onSwing } = spec;
  const material = (c: string) => new three.MeshStandardMaterial({ color: c, roughness: 0.7 });
  const box = (parent: Object3D, w: number, h: number, d: number, c: string, x: number, y: number, z: number) => {
    const mesh = new three.Mesh(new three.BoxGeometry(w, h, d), material(c));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const root = new three.Group();
  root.name = "door";
  const post = 0.08;
  box(root, post, height + post, 0.12, frame, -width / 2 - post / 2, (height + post) / 2, 0);
  box(root, post, height + post, 0.12, frame, width / 2 + post / 2, (height + post) / 2, 0);
  box(root, width + post * 2, post, 0.12, frame, 0, height + post / 2, 0);

  const side = hinge === "left" ? -1 : 1;
  const pivot = new three.Group();
  pivot.position.set((side * width) / 2, 0, 0);
  root.add(pivot);
  const leaf = box(pivot, width - 0.02, height - 0.02, 0.05, color, (-side * width) / 2, height / 2, 0);
  for (const y of [-0.42, 0.38]) box(leaf, width * 0.62, height * 0.3, 0.02, new three.Color(color).multiplyScalar(0.86).getStyle(), 0, y * height * 0.5, 0.03);
  const handle = new three.Mesh(new three.SphereGeometry(0.045, 12, 8), material(knob));
  handle.position.set(-side * (width / 2 - 0.12), 0, 0.05);
  leaf.add(handle);

  let swing = { x: 0, v: 0 };
  let target = 0;
  let waiting: { until: (x: number) => boolean; done(): void }[] = [];
  const settle = () => {
    pivot.rotation.y = -side * swing.x * OPEN_ANGLE;
    const due = waiting.filter((w) => w.until(swing.x));
    waiting = waiting.filter((w) => !w.until(swing.x));
    for (const w of due) w.done();
  };
  const move = (to: number, until: (x: number) => boolean) => {
    /* A newer move settles the older ones: nobody waits for a swing that was turned round. */
    if (to !== target) {
      waiting.splice(0).forEach((w) => w.done());
      target = to;
      onSwing?.(to === 1);
    }
    if (!motion) {
      swing = { x: to, v: 0 };
      settle();
      return Promise.resolve();
    }
    /* Already there (open, or shut): nothing to wait for. */
    if (until(swing.x) && Math.abs(swing.x - to) < 0.25) return Promise.resolve();
    return new Promise<void>((done) => waiting.push({ until, done }));
  };
  const spot = (z: number, space?: Object3D): Vec3 => {
    const v = new three.Vector3(0, 0, z);
    root.updateWorldMatrix(true, false);
    root.localToWorld(v);
    const into = space ?? root.parent;
    if (into) {
      into.updateWorldMatrix(true, false);
      into.worldToLocal(v);
    }
    return { x: v.x, y: 0, z: v.z };
  };

  /** Who is using the doorway, and who waits, in the order they came. */
  const line: { who: string; turn: Promise<void>; go: () => void }[] = [];

  return {
    root,
    open: () => move(1, (x) => x > 0.8),
    /* Not in someone's face: while anyone is in line for the doorway, it stays open. */
    close: () => (line.length ? Promise.resolve() : move(0, (x) => x < 0.04)),
    get openness() {
      return swing.x;
    },
    approach: (distance, space) => spot(distance, space),
    beyond: (distance, space) => spot(-distance, space),
    get inward() {
      return root.rotation.y + Math.PI;
    },
    claim(who) {
      const mine = line.find((l) => l.who === who);
      if (mine) return mine.turn;
      let go = () => {};
      const turn = new Promise<void>((done) => (go = done));
      line.push({ who, turn, go });
      if (line.length === 1) go();
      return turn;
    },
    release(who) {
      const i = line.findIndex((l) => l.who === who);
      if (i < 0) return;
      line.splice(i, 1);
      if (i === 0) line[0]?.go();
    },
    ahead(who) {
      return line.findIndex((l) => l.who === who);
    },
    update(dt) {
      if (!motion || (Math.abs(swing.x - target) < 1e-4 && Math.abs(swing.v) < 1e-4)) return;
      /* Soft spring: opens with a little overshoot and settles, as a real door does. */
      swing = springStep(swing, target, Math.min(dt, 1 / 30), 70, 10);
      settle();
    },
  };
}
