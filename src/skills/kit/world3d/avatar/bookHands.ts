import type { Object3D, Quaternion, Vector3 } from "three";
import type { OpenBook } from "../props/readingNook";
import type { ArmAim } from "./rig";

/**
 * A book in Koda's paws. The arms are posed first and the book is then put
 * where the paws are, so they always touch it: a paw reaches up, the book
 * slides off the shelf into it, is hugged on the way, opens on the lap, is
 * held by its edges to read, and a paw leads each page across.
 *
 * Everything is in the avatar's own frame (feet at 0, facing +z): hang the
 * book on the avatar's root and it goes wherever Koda goes.
 */
type Three = typeof import("three");
type Point = readonly [number, number, number];
/** From each arm: its shoulder, and the paw as it hangs straight down. Left (−x, the reader's right) first. */
export type Hands = readonly { shoulder: Point; paw: Point }[];

/** Where the arms are, as [x, z] turns; z is inward. */
const HUG = { x: -1.12, z: 0.62 } as const;
const LAP = { x: -0.98, z: 0.08 } as const;
const READ = { x: -1.3, z: 0.06 } as const;
/** The page's lean toward the face. */
const TILT = { lap: -0.3, read: -0.86 } as const;
const HUG_AT = { y: 0.82, z: 0.33 } as const;

const USUAL: Hands = [-1, 1].map((s) => ({ shoulder: [s * 0.31, 0.9, 0], paw: [s * 0.09, -0.42, 0.03] }) as const);

/** Measure a loaded avatar's arms (the usual ones where it has none). */
export function handsOf(three: Three, root: Object3D): Hands {
  root.updateMatrixWorld(true);
  return ["ArmL", "ArmR"].map((name, i) => {
    const arm = root.getObjectByName(name);
    const paw = arm?.getObjectByName(i ? "PawR" : "PawL") ?? arm?.getObjectByName(i ? "GloveR" : "GloveL");
    if (!arm || !paw) return USUAL[i];
    const was = arm.rotation.clone();
    arm.rotation.set(0, 0, 0);
    arm.updateMatrixWorld(true);
    const shoulder = root.worldToLocal(arm.getWorldPosition(new three.Vector3()));
    const at = root.worldToLocal(new three.Box3().setFromObject(paw).getCenter(new three.Vector3())).sub(shoulder);
    arm.rotation.copy(was);
    arm.updateMatrixWorld(true);
    return { shoulder: shoulder.toArray(), paw: at.toArray() };
  });
}

const aim = (side: number, a: { x: number; z: number }): ArmAim => ({ x: a.x, z: -side * a.z });
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => {
  const c = Math.max(0, Math.min(1, k));
  return c * c * (3 - 2 * c);
};
const between = (a: ArmAim, b: ArmAim, k: number): ArmAim => ({ x: mix(a.x, b.x, k), z: mix(a.z, b.z, k) });

/** Where a paw is with its arm turned so. */
export function pawAt({ shoulder, paw }: Hands[number], { x, z }: ArmAim): Point {
  const [px, py, pz] = paw;
  const qx = px * Math.cos(z) - py * Math.sin(z);
  const qy = px * Math.sin(z) + py * Math.cos(z);
  return [shoulder[0] + qx, shoulder[1] + qy * Math.cos(x) - pz * Math.sin(x), shoulder[2] + qy * Math.sin(x) + pz * Math.cos(x)];
}

/** How to turn an arm so its paw points at `to` (or lies on it, at arm's length). The opposite of `pawAt`. */
export function aimAt({ shoulder, paw }: Hands[number], to: Point): ArmAim {
  const [px, py, pz] = paw;
  const tx = to[0] - shoulder[0], ty = to[1] - shoulder[1], tz = to[2] - shoulder[2];
  const reach = Math.hypot(px, py), far = Math.hypot(tx, ty, tz) || 1;
  const across = Math.max(-0.98, Math.min(0.98, (tx * Math.hypot(px, py, pz)) / far / reach));
  const z = -Math.acos(across) - Math.atan2(py, px);
  const down = px * Math.sin(z) + py * Math.cos(z);
  const x = Math.atan2(tz, ty) - Math.atan2(pz, down);
  return { x: Math.atan2(Math.sin(x), Math.cos(x)), z: Math.atan2(Math.sin(z), Math.cos(z)) };
}

/** The arms and the book of someone who sits and reads: `up` 0 = book on the lap, 1 = held up to read. */
export function readingHold(hands: Hands, up: number) {
  const arms = [-1, 1].map((s) => between(aim(s, LAP), aim(s, READ), up));
  const [l, r] = arms.map((a, i) => pawAt(hands[i], a));
  /* The paws hold the lower half of the outer edges. */
  const tilt = mix(TILT.lap, TILT.read, up);
  const along = 0.045;
  return {
    arms,
    tilt,
    span: r[0] - l[0],
    at: [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2 - Math.sin(tilt) * along - 0.01, (l[2] + r[2]) / 2 + Math.cos(tilt) * along] as Point,
  };
}

export interface BookHands {
  /** Reach to a book standing at this point (world, its middle), cover facing `yaw`, and bring it to the chest. `onLift`: it leaves the shelf now. */
  take(from: Vector3, yaw: number, onLift?: () => void): Promise<void>;
  /** The same the other way: up to its place on the shelf and let go. `onLeft`: it stands there again. */
  putBack(to: Vector3, yaw: number, onLeft?: () => void): Promise<void>;
  /** The book is in the paws at once (or gone). */
  give(has: boolean): void;
  has(): boolean;
  /** Each frame, before the avatar is posed. Says how the arms are: `by` 0 = their own, 1 = all the book's. */
  update(dt: number, now: { sitting: boolean; reading: boolean; lookingUp: boolean }): { arms: ArmAim[]; by: number; open: number; up: number };
  /** How far the reach is, 0–1: a little stretch and eyes on the shelf go with it. */
  reaching(): number;
}

const TAKE = { reach: 0.5, slide: 0.45, hug: 0.55 } as const;
const WHOLE = TAKE.reach + TAKE.slide + TAKE.hug;
/** How far along the way from shelf to chest: putting back runs it backwards. */
const wayAt = (g: { t: number; back: boolean }) => (g.back ? Math.max(0, WHOLE - g.t) : g.t);

export function createBookHands(three: Three, avatar: Object3D, book: OpenBook, motion: boolean): BookHands {
  const hands = handsOf(three, avatar);
  avatar.add(book.root);
  book.root.visible = false;
  /* Shut and facing forward: cover to +z, top up. */
  const forward = new three.Quaternion().setFromRotationMatrix(new three.Matrix4().makeBasis(new three.Vector3(0, 0, 1), new three.Vector3(1, 0, 0), new three.Vector3(0, 1, 0)));
  const reading = new three.Quaternion();
  const up = new three.Vector3(0, 1, 0);
  const turn = new three.Quaternion();
  const at = new three.Vector3();
  const goal = new three.Vector3();

  let held = false;
  let by = 0;
  let open = 0;
  let lift = 0;
  /** A book on its way from the shelf to the chest, or `back`. */
  let grab: { t: number; back: boolean; from: Vector3; turned: Quaternion; reach: ArmAim; onLift?: () => void; done(): void } | null = null;
  const step = (from: number, to: number, by: number) => (motion ? from + Math.max(-by, Math.min(by, to - from)) : to);

  /** A shut book's middle is half a page from its spine. */
  const shutAt = (middle: Vector3, q: Quaternion) => middle.addScaledVector(goal.set(0, 1, 0).applyQuaternion(q), -book.size / 2);

  const move = (from: Vector3, yaw: number, back: boolean, onLift?: () => void): Promise<void> => {
    if (grab) grab.done();
    if (!motion) {
      onLift?.();
      held = !back;
      return Promise.resolve();
    }
    avatar.updateMatrixWorld(true);
    const local = avatar.worldToLocal(from.clone());
    const facing = new three.Euler().setFromQuaternion(avatar.getWorldQuaternion(turn), "YXZ").y;
    const turned = new three.Quaternion().setFromAxisAngle(up, yaw - facing).multiply(forward);
    /* Aim the arm at the book: how high it stands says how far up the arm goes. */
    const [, sy, sz] = hands[0].shoulder;
    const angle = -Math.PI / 2 - Math.atan2(local.y - sy, Math.max(0.2, local.z - sz));
    return new Promise((done) => {
      grab = { t: 0, back, from: local, turned, reach: { x: Math.max(-2.5, Math.min(-1.2, angle)), z: 0.2 }, onLift, done };
      open = 0;
      lift = 0;
    });
  };

  return {
    take: (from, yaw, onLift) => move(from, yaw, false, onLift),
    putBack: (to, yaw, onLeft) => move(to, yaw, true, onLeft),
    give(has) {
      grab?.done();
      grab = null;
      held = has;
      if (!has) book.root.visible = false;
    },
    has: () => held,
    reaching: () => (grab ? smooth(wayAt(grab) / TAKE.reach) * (1 - smooth((wayAt(grab) - TAKE.reach - TAKE.slide) / TAKE.hug)) : 0),
    update(dt, now) {
      const steady = held && !grab;
      const wantOpen = steady && now.sitting && now.reading;
      open = step(open, wantOpen ? 1 : 0, dt / 0.9);
      lift = step(lift, wantOpen && open > 0.85 && !now.lookingUp ? 1 : 0, dt / 0.6);
      by = step(by, held || grab ? 1 : 0, dt / 0.35);
      const o = smooth(open);
      const hold = readingHold(hands, smooth(lift));
      const arms = [-1, 1].map((s, i) => between(aim(s, HUG), hold.arms[i], now.sitting ? Math.max(o, 0.001) : o));

      const hugged = forward;
      at.set(0, HUG_AT.y, HUG_AT.z);
      shutAt(at, hugged);
      reading.setFromEuler(new three.Euler(hold.tilt, 0, 0));
      book.root.quaternion.copy(hugged).slerp(reading, o);
      book.root.position.copy(at).lerp(goal.set(...hold.at), o);
      /* As wide as the paws are apart. */
      book.root.scale.setScalar(mix(1, Math.max(0.8, Math.min(1.25, (hold.span - 0.04) / (book.size * 1.96))), o));
      book.setOpen(o);
      book.root.visible = held;

      /* The paw on the page's side leads it to the fold, then goes back to its edge: the reader's right, or the left when going back. */
      const page = book.turning();
      if (page !== null && o === 1) {
        const lead = Math.sin(Math.min(1, page * 1.25) * Math.PI);
        const i = book.turnedBack() ? 1 : 0;
        arms[i] = { x: arms[i].x - lead * 0.52, z: arms[i].z + (i ? -1 : 1) * lead * 0.36 };
      }

      if (grab) {
        grab.t += dt;
        const time = wayAt(grab);
        const reach = smooth(time / TAKE.reach);
        const slid = smooth((time - TAKE.reach) / TAKE.slide);
        const home = smooth((time - TAKE.reach - TAKE.slide) / TAKE.hug);
        if (grab.back && slid === 0 && held) {
          grab.onLift?.();
          held = false;
        } else if (!grab.back && slid > 0 && grab.onLift) {
          grab.onLift();
          grab.onLift = undefined;
          held = true;
        }
        const rest: ArmAim = { x: -0.1, z: 0.12 };
        const reached = between(rest, grab.reach, reach);
        arms[0] = between(reached, arms[0], home);
        arms[1] = between({ x: -0.1, z: 0.12 }, arms[1], home);
        const paw = pawAt(hands[0], reached);
        const inPaw = goal.set(paw[0] + 0.12, paw[1] + 0.06, paw[2] + 0.09).clone();
        const path = grab.from.clone().lerp(inPaw, slid);
        /* Out first, then down. */
        path.z -= Math.sin(slid * Math.PI) * 0.05;
        shutAt(path, grab.turned);
        const ended = book.root.position.clone();
        book.root.position.copy(path).lerp(ended, home);
        book.root.quaternion.copy(grab.turned).slerp(hugged, home);
        book.root.visible = held;
        if (grab.t >= WHOLE) {
          const { done } = grab;
          grab = null;
          done();
        }
      }
      return { arms, by: smooth(by), open: o, up: smooth(lift) };
    },
  };
}
