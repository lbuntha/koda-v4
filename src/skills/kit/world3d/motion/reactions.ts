/**
 * One-off reactions: an object answers a tap or an event (hops, pops, drops,
 * flips…), with the kit's own small physics. Each is plain data, returns a
 * Promise that settles when it is done, and pauses the object's always-on
 * motions while it plays. Under reduced motion it jumps to its end at once.
 */
import type { Color, Material, Mesh, Object3D } from "three";
import { airTime, arcHeight, GRAVITY, hopPath, springStep, squash, type Vec3 } from "../physics";
import type { Motions } from "./motions";

type Axis = "x" | "y" | "z";

export type Reaction =
  /** Jumps up and lands with a squash. */
  | { move: "hop"; height?: number }
  /** Jumps along an arc to `to`, turning to face it if `face`. */
  | { move: "hopTo"; to: Vec3; height?: number; face?: boolean; yawOffset?: number }
  /** Springs from small to full size: appearing. */
  | { move: "pop"; from?: number }
  /** A quick squash and stretch: being tapped. */
  | { move: "squash" }
  /** A happy side-to-side shake. */
  | { move: "wiggle" }
  /** A "no" shake: a wrong choice. */
  | { move: "shake" }
  /** A short bright flash. Needs a lit material (standard, lambert, phong). */
  | { move: "glow"; color?: string; seconds?: number }
  /** Goes down by `depth` (under water, into the ground). */
  | { move: "sink"; depth?: number }
  /** Comes up by `height`. */
  | { move: "rise"; height?: number }
  /** Falls with gravity onto `floor` (moving over to `to`), bouncing to rest. */
  | { move: "drop"; floor?: number; to?: { x: number; z: number }; bounce?: number }
  /** Falls into something that may be moving (a basket Koda runs with): give it as react's `into`. */
  | { move: "dropInto"; seconds?: number }
  /** Tumbles over the ground to `to` and settles with rotation `end` (dice). */
  | { move: "roll"; to: Vec3; turns?: number; end?: Vec3 }
  /** Turns over like a card. Swap its face in `onHalf` (see react's options). */
  | { move: "flip"; axis?: Axis }
  /** Sprouts up with a little overshoot. */
  | { move: "grow"; from?: number }
  /** Travels along points, walking or (with `hop`) hopping point to point. */
  | { move: "followPath"; points: Vec3[]; speed?: number; hop?: number; face?: boolean; yawOffset?: number }
  /** Tilts to `angle` on a wobbly spring, and stays there: a seesaw, a balance. */
  | { move: "balance"; angle: number; axis?: "x" | "z" }
  /** Colour spreads into the object. */
  | { move: "paintFill"; color: string; seconds?: number }
  /** A line draws itself from start to end (lines and tubes). */
  | { move: "drawOn"; seconds?: number };

export type ReactionMove = Reaction["move"];

export const REACTION_MOVES: readonly ReactionMove[] = [
  "hop",
  "hopTo",
  "pop",
  "squash",
  "wiggle",
  "shake",
  "glow",
  "sink",
  "rise",
  "drop",
  "dropInto",
  "roll",
  "flip",
  "grow",
  "followPath",
  "balance",
  "paintFill",
  "drawOn",
];

export interface ReactOptions {
  /** flip: called once, halfway, when the back is turned to the child. */
  onHalf?: () => void;
  /** dropInto: what to land in. It is followed every frame, so it may move. */
  into?: Object3D;
}

export interface Reactions {
  react(object: Object3D, reaction: Reaction, options?: ReactOptions): Promise<void>;
  /** True while `object` is reacting. */
  busy(object: Object3D): boolean;
  /** Jump every running reaction (or just `object`'s) to its end. */
  finish(object?: Object3D): void;
  update(dt: number): void;
  dispose(): void;
}

/** A running reaction: steps until done; `end` puts it straight at its end state. */
interface Tween {
  step(dt: number): boolean;
  end(): void;
}

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

type Lit = Material & { emissive?: Color; emissiveIntensity?: number; color?: Color };

/** The object's own materials (cloned once), so changing them never changes its neighbours. */
function ownMaterials(object: Object3D): Lit[] {
  const out: Lit[] = [];
  object.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh && !(node as { isLine?: boolean }).isLine) return;
    if (!mesh.userData.ownMaterial) {
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => m.clone()) : mesh.material.clone();
      mesh.userData.ownMaterial = true;
    }
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) out.push(m as Lit);
  });
  return out;
}

/** The time a hop of this height takes (up and down). */
export const hopSeconds = (height: number) => airTime(Math.sqrt(2 * GRAVITY * Math.max(0.01, height)));

function landing(o: Object3D, s0: Vec3, seconds = 0.22) {
  let t = 0;
  return (dt: number) => {
    t += dt;
    const sq = squash(t / seconds);
    o.scale.set(s0.x * sq.xz, s0.y * sq.y, s0.z * sq.xz);
    return t >= seconds;
  };
}

function tween(o: Object3D, r: Reaction, three: typeof import("three"), options: ReactOptions): Tween {
  const p0 = o.position.clone();
  const r0 = o.rotation.clone();
  const s0 = o.scale.clone();
  let t = 0;

  switch (r.move) {
    case "hop": {
      const launch = Math.sqrt(2 * GRAVITY * (r.height ?? 0.35));
      const air = airTime(launch);
      let land: ((dt: number) => boolean) | null = null;
      return {
        step(dt) {
          t += dt;
          if (t < air) {
            o.position.y = p0.y + arcHeight(t, launch);
            return false;
          }
          o.position.y = p0.y;
          land ??= landing(o, s0);
          return land(dt);
        },
        end() {
          o.position.y = p0.y;
          o.scale.copy(s0);
        },
      };
    }
    case "hopTo": {
      const height = r.height ?? 0.4;
      const seconds = Math.max(0.45, hopSeconds(height));
      if (r.face) o.rotation.y = Math.atan2(r.to.x - p0.x, r.to.z - p0.z) + (r.yawOffset ?? 0);
      let land: ((dt: number) => boolean) | null = null;
      return {
        step(dt) {
          t += dt;
          if (t < seconds) {
            const p = hopPath(p0, r.to, t / seconds, height);
            o.position.set(p.x, p.y, p.z);
            return false;
          }
          o.position.set(r.to.x, r.to.y, r.to.z);
          land ??= landing(o, s0);
          return land(dt);
        },
        end() {
          o.position.set(r.to.x, r.to.y, r.to.z);
          o.scale.copy(s0);
        },
      };
    }
    case "pop":
    case "grow": {
      const from = Math.max(0.001, r.from ?? 0.001);
      let up = { x: from, v: 0 };
      let wide = { x: from, v: 0 };
      return {
        step(dt) {
          t += dt;
          // grow leads with height (a sprout); pop grows evenly with a bounce.
          up = springStep(up, 1, dt, r.move === "grow" ? 320 : 260, r.move === "grow" ? 13 : 16);
          wide = r.move === "grow" ? springStep(wide, 1, dt, 150, 12) : up;
          o.scale.set(s0.x * Math.max(0.001, wide.x), s0.y * Math.max(0.001, up.x), s0.z * Math.max(0.001, wide.x));
          const settled = Math.abs(up.x - 1) < 0.003 && Math.abs(up.v) < 0.02 && Math.abs(wide.x - 1) < 0.003 && Math.abs(wide.v) < 0.02;
          return settled || t > 2;
        },
        end() {
          o.scale.copy(s0);
        },
      };
    }
    case "squash": {
      const land = landing(o, s0, 0.28);
      return { step: land, end: () => o.scale.copy(s0) };
    }
    case "wiggle":
    case "shake": {
      const seconds = r.move === "wiggle" ? 0.5 : 0.45;
      return {
        step(dt) {
          t += dt;
          const k = clamp01(t / seconds);
          if (r.move === "wiggle") o.rotation.z = r0.z + Math.sin(t * 25) * 0.22 * (1 - k);
          else o.position.x = p0.x + Math.sin(t * 32) * 0.07 * (1 - k);
          return k >= 1;
        },
        end() {
          o.rotation.z = r0.z;
          o.position.x = p0.x;
        },
      };
    }
    case "glow": {
      const seconds = r.seconds ?? 0.7;
      const color = new three.Color(r.color ?? "#ffffff");
      const mats = ownMaterials(o).filter((m) => m.emissive && typeof m.emissiveIntensity === "number");
      const before = mats.map((m) => ({ color: m.emissive!.clone(), intensity: m.emissiveIntensity! }));
      for (const m of mats) m.emissive!.copy(color);
      const restore = () =>
        mats.forEach((m, i) => {
          m.emissive!.copy(before[i].color);
          m.emissiveIntensity = before[i].intensity;
        });
      return {
        step(dt) {
          t += dt;
          const k = clamp01(t / seconds);
          for (const m of mats) m.emissiveIntensity = Math.sin(Math.PI * k) * 0.9;
          if (k >= 1) restore();
          return k >= 1;
        },
        end: restore,
      };
    }
    case "sink":
    case "rise": {
      const by = r.move === "sink" ? -(r.depth ?? 0.4) : (r.height ?? 0.4);
      const seconds = 0.6;
      return {
        step(dt) {
          t += dt;
          const k = clamp01(t / seconds);
          o.position.y = p0.y + by * ease(k);
          return k >= 1;
        },
        end() {
          o.position.y = p0.y + by;
        },
      };
    }
    case "drop": {
      const floor = r.floor ?? 0;
      const bounce = r.bounce ?? 0.35;
      const to = r.to ?? { x: p0.x, z: p0.z };
      const fall = Math.sqrt((2 * Math.max(0, p0.y - floor)) / GRAVITY);
      let y = p0.y;
      let v = 0;
      let land: ((dt: number) => boolean) | null = null;
      return {
        step(dt) {
          t += dt;
          const k = fall > 0 ? clamp01(t / fall) : 1;
          o.position.x = p0.x + (to.x - p0.x) * k;
          o.position.z = p0.z + (to.z - p0.z) * k;
          if (!land) {
            v -= GRAVITY * dt;
            y += v * dt;
            if (y <= floor) {
              y = floor;
              v = -v * bounce;
              if (v < 0.5) land = landing(o, s0);
            }
            o.position.y = y;
            return false;
          }
          return land(dt);
        },
        end() {
          o.position.set(to.x, floor, to.z);
          o.scale.copy(s0);
        },
      };
    }
    case "dropInto": {
      const seconds = r.seconds ?? 0.7;
      const at = p0.clone();
      const follow = () => {
        if (!options.into) return at.copy(p0);
        options.into.getWorldPosition(at);
        return o.parent ? o.parent.worldToLocal(at) : at;
      };
      return {
        step(dt) {
          t += dt;
          const k = clamp01(t / seconds);
          const to = follow();
          // Across at an even pace, down faster and faster: a fall that always lands in it.
          o.position.set(p0.x + (to.x - p0.x) * k, p0.y + (to.y - p0.y) * k * k, p0.z + (to.z - p0.z) * k);
          return k >= 1;
        },
        end() {
          o.position.copy(follow());
        },
      };
    }
    case "roll": {
      const turns = r.turns ?? 2;
      const dx = r.to.x - p0.x;
      const dz = r.to.z - p0.z;
      const len = Math.hypot(dx, dz) || 1;
      const seconds = 0.8 + turns * 0.12;
      const end = r.end ?? { x: r0.x, y: r0.y, z: r0.z };
      // Whole turns about each axis, so the dice ends on the face asked for.
      const spinX = Math.round((dz / len) * turns) * Math.PI * 2;
      const spinZ = Math.round((-dx / len) * turns) * Math.PI * 2;
      return {
        step(dt) {
          t += dt;
          const k = clamp01(t / seconds);
          const e = 1 - (1 - k) * (1 - k) * (1 - k); // fast, then settles
          o.position.x = p0.x + dx * e;
          o.position.z = p0.z + dz * e;
          o.position.y = r.to.y + Math.abs(Math.sin(Math.PI * k * 3)) * 0.12 * (1 - k);
          o.rotation.set(r0.x + (end.x + spinX - r0.x) * e, r0.y + (end.y - r0.y) * e, r0.z + (end.z + spinZ - r0.z) * e);
          return k >= 1;
        },
        end() {
          o.position.set(r.to.x, r.to.y, r.to.z);
          o.rotation.set(end.x, end.y, end.z);
        },
      };
    }
    case "flip": {
      const axis = r.axis ?? "y";
      const seconds = 0.55;
      let half = false;
      const halfway = () => {
        if (half) return;
        half = true;
        options.onHalf?.();
      };
      return {
        step(dt) {
          t += dt;
          const k = clamp01(t / seconds);
          o.rotation[axis] = r0[axis] + Math.PI * ease(k);
          o.position.y = p0.y + Math.sin(Math.PI * k) * 0.15;
          if (k >= 0.5) halfway();
          return k >= 1;
        },
        end() {
          halfway();
          o.rotation[axis] = r0[axis] + Math.PI;
          o.position.y = p0.y;
        },
      };
    }
    case "followPath": {
      const points = r.points.length ? r.points : [p0];
      const speed = r.speed ?? 1.2;
      const legs: { from: Vec3; to: Vec3; seconds: number }[] = [];
      let from: Vec3 = { x: p0.x, y: p0.y, z: p0.z };
      for (const to of points) {
        const d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
        legs.push({ from, to, seconds: r.hop ? Math.max(0.35, d / speed) : Math.max(1e-4, d / speed) });
        from = to;
      }
      let leg = 0;
      let legT = 0;
      const last = points[points.length - 1];
      return {
        step(dt) {
          legT += dt;
          while (leg < legs.length && legT >= legs[leg].seconds) {
            legT -= legs[leg].seconds;
            leg += 1;
          }
          if (leg >= legs.length) {
            o.position.set(last.x, last.y, last.z);
            return true;
          }
          const { from: a, to: b, seconds } = legs[leg];
          const k = legT / seconds;
          const p = r.hop ? hopPath(a, b, k, r.hop) : { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
          o.position.set(p.x, p.y, p.z);
          if (r.face && (b.x !== a.x || b.z !== a.z)) o.rotation.y = Math.atan2(b.x - a.x, b.z - a.z) + (r.yawOffset ?? 0);
          return false;
        },
        end() {
          o.position.set(last.x, last.y, last.z);
        },
      };
    }
    case "balance": {
      const axis = r.axis ?? "z";
      let s = { x: o.rotation[axis], v: 0 };
      return {
        step(dt) {
          t += dt;
          s = springStep(s, r.angle, dt, 60, 6);
          o.rotation[axis] = s.x;
          return (Math.abs(s.x - r.angle) < 0.002 && Math.abs(s.v) < 0.01) || t > 4;
        },
        end() {
          o.rotation[axis] = r.angle;
        },
      };
    }
    case "paintFill": {
      const seconds = r.seconds ?? 0.8;
      const target = new three.Color(r.color);
      const mats = ownMaterials(o).filter((m) => m.color);
      const start = mats.map((m) => m.color!.clone());
      return {
        step(dt) {
          t += dt;
          const k = clamp01(t / seconds);
          mats.forEach((m, i) => m.color!.copy(start[i]).lerp(target, ease(k)));
          return k >= 1;
        },
        end() {
          for (const m of mats) m.color!.copy(target);
        },
      };
    }
    case "drawOn": {
      const seconds = r.seconds ?? 1.2;
      const geos: { geo: import("three").BufferGeometry; count: number; step: number }[] = [];
      o.traverse((node) => {
        const g = (node as Mesh).geometry;
        if (!g) return;
        const mesh = (node as Mesh).isMesh;
        geos.push({ geo: g, count: g.index ? g.index.count : g.attributes.position.count, step: mesh ? 3 : 1 });
      });
      const set = (k: number) => {
        for (const { geo, count, step } of geos) geo.setDrawRange(0, Math.floor((count * k) / step) * step);
      };
      set(0);
      return {
        step(dt) {
          t += dt;
          const k = clamp01(t / seconds);
          set(k);
          return k >= 1;
        },
        end() {
          for (const { geo } of geos) geo.setDrawRange(0, Infinity);
        },
      };
    }
  }
}

export function createReactions(three: typeof import("three"), motions: Motions | null, motion: boolean): Reactions {
  const running = new Map<Object3D, { tween: Tween; done: () => void; release: () => void }>();

  const settle = (object: Object3D, jump: boolean) => {
    const run = running.get(object);
    if (!run) return;
    running.delete(object);
    if (jump) run.tween.end();
    run.release();
    run.done();
  };

  return {
    react(object, reaction, options = {}) {
      settle(object, true); // one reaction at a time per object: the last one ends first
      return new Promise<void>((done) => {
        const release = motions?.hold(object) ?? (() => {});
        const t = tween(object, reaction, three, options);
        running.set(object, { tween: t, done, release });
        if (!motion) settle(object, true);
      });
    },
    busy: (object) => running.has(object),
    finish(object) {
      if (object) settle(object, true);
      else for (const o of [...running.keys()]) settle(o, true);
    },
    update(dt) {
      for (const [object, run] of [...running]) if (run.tween.step(dt)) settle(object, false);
    },
    dispose() {
      for (const o of [...running.keys()]) settle(o, true);
    },
  };
}
