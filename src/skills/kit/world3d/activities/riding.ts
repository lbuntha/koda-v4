import type { Object3D, Vector3 } from "three";
import type { ActorPose } from "../avatar/actor";
import { createHelmet } from "../avatar/helmet";
import { aimAt, handsOf, pawAt, type Hands } from "../avatar/bookHands";
import { KICK } from "../avatar/body";
import { disposeTree, type AvatarPoseInput } from "../avatar/loadAvatar";
import type { ArmAim } from "../avatar/rig";
import { buildScooter, SCOOTER_DECK, type ParkingPlace } from "../props/scooter";

/** One push: the foot sweeps back along the ground, then comes home. Seconds. */
const PUSH = { sweep: 0.42, home: 0.34, glide: 1.5 } as const;
const LEAN = 0.12;
/** Koda walks this far to a scooter left standing. */
const CLOSE = 8.5;
/** Arms held out to the handlebar. */
const OUT = -1.3;
/** Seconds: the foot works the kickstand; both paws lift the helmet. */
const PROP_TIME = 0.6, HELMET_TIME = 0.75;
const smooth = (n: number) => {
  const k = Math.max(0, Math.min(1, n));
  return k * k * (3 - 2 * k);
};

/** Where the pushing foot is, `t` seconds into a push; undefined = both feet on the board. */
export function pushAt(t: number): AvatarPoseInput["kick"] {
  const whole = PUSH.sweep + PUSH.home;
  if (t < 0 || t >= whole) return undefined;
  const by = smooth(t / 0.12) * smooth((whole - t) / 0.2);
  if (t < PUSH.sweep) return { by, sweep: -0.7 + 1.7 * smooth(t / PUSH.sweep), lift: 0 };
  const home = (t - PUSH.sweep) / PUSH.home;
  return { by, sweep: 1 - smooth(home), lift: Math.sin(Math.PI * home) };
}

/** Where Koda is with the scooter. */
export type Seat =
  /** Nowhere near: the scooter looks after itself. */
  | "off"
  /** Riding it. */
  | "on"
  /** In the air on the way onto it, or off it: it holds still. */
  | "boarding" | "leaving"
  /** Walking beside it, a paw on the handlebar. */
  | "led";

export interface RideStep {
  /** The scooter is out. */
  on: boolean;
  seat: Seat;
  /** How far Koda turned this frame (radians). */
  turned: number;
  /** A stand close by, to leave the scooter in. */
  parking?: ParkingPlace | null;
  /** Reduced motion: no popping in and out. */
  still?: boolean;
}

export interface Riding {
  /** Every frame, after Koda's step. What the scooter adds to Koda's pose; undefined = nothing. */
  step(dt: number, pose: ActorPose, now: RideStep): AvatarPoseInput | undefined;
  /** Where the scooter stands on its own; null while ridden or put away. */
  standing(): ParkingPlace | null;
  /** Where it is now. */
  at(): ParkingPlace;
  /** Where a grip of the handlebar is (side -1 or 1), in the place's own measures. */
  grip(side: number, out: Vector3): Vector3;
  /** Before getting on: where the scooter waits. Where it stands already if that is within `reach`, else in the stand, else beside Koda. */
  wait(koda: ParkingPlace, stand: ParkingPlace | null, reach?: number): ParkingPlace;
  /** Put it in this place by itself, on its kickstand. */
  stand(place: ParkingPlace): void;
  /** Where Koda stands to hold a scooter that is at `place`, facing the same way. */
  beside(place: ParkingPlace): { x: number; z: number };
  /** Where Koda's feet go on the deck of a scooter at `place`. */
  deck(place: ParkingPlace): { x: number; z: number };
  /** Koda's foot puts the kickstand down, or folds it away. */
  prop(down: boolean): Promise<void>;
  /** Koda puts the helmet on, or takes it off and hangs it on the handlebar. */
  helmet(on: boolean): Promise<void>;
  /** Evening: the lamp shines. */
  light(on: boolean): void;
  /** Put it all away, e.g. for another colour. */
  dispose(): void;
}

/**
 * Koda and a scooter, for any place with an actor: riding it (a push with one
 * foot to get going and now and then on the way, a lean into the turns) and
 * walking beside it. The paws stay on the grips, whoever rides: the handlebar
 * is set to fit them. `tone` is the colour of the scooter and its helmet.
 */
export function createRiding(three: typeof import("three"), parent: Object3D, avatar: { root: Object3D }, tone: string): Riding {
  const scooter = buildScooter(three, tone);
  const helmet = createHelmet(three, tone);
  parent.add(scooter.root);
  let push = Infinity, last = 0, lean = 0;

  /* The rider's own arms; measured again when the child changes character. */
  let hands: Hands | undefined;
  let arm: Object3D | undefined;
  const belongs = (node: Object3D | null | undefined): boolean => Boolean(node && (node === avatar.root || belongs(node.parent)));
  const measure = (): Hands => {
    if (hands && (!arm || belongs(arm))) return hands;
    arm = avatar.root.getObjectByName("ArmR");
    hands = handsOf(three, avatar.root);
    const [x, y, z] = pawAt(hands[1], { x: OUT, z: 0 });
    /* Short arms stand a little nearer to the handlebar. */
    const stance = Math.max(0.05, Math.min(0.17, 0.43 - z));
    scooter.fit({ x, y: y + SCOOTER_DECK - 0.015, z: z + stance }, stance);
    return hands;
  };
  /** From Koda walking beside it, to the scooter's middle. */
  const aside = () => {
    const [{ shoulder, paw }] = [measure()[1]];
    const { x, y, z } = scooter.bar;
    const over = shoulder[0] + paw[0];
    const up = y - shoulder[1];
    const ahead = Math.sqrt(Math.max(0.01, paw[0] ** 2 + paw[1] ** 2 + paw[2] ** 2 - up * up - paw[0] ** 2));
    return { x: over + x, z: ahead - z };
  };

  const point = new three.Vector3(), tip = new three.Euler(), turnBack = new three.Quaternion();
  /** How this arm lies on a grip, with Koda's body as it is drawn. */
  const hold = (index: number, side: number, pose: ActorPose, feet: number, roll: number): ArmAim => {
    scooter.grip(side, point);
    const dx = point.x - pose.x, dz = point.z - pose.z, c = Math.cos(pose.yaw), s = Math.sin(pose.yaw);
    point.set(dx * c - dz * s, point.y - feet, dx * s + dz * c);
    point.applyQuaternion(turnBack.setFromEuler(tip.set(pose.lean ?? 0, pose.twist ?? 0, roll)).invert());
    point.y = point.y / (pose.stretch || 1) + 0.015;
    const hand = measure()[index];
    /* `aimAt` works for the right-hand side; the other is its mirror. */
    if (index) return aimAt(hand, [point.x, point.y, point.z]);
    const flip = ([x, y, z]: readonly [number, number, number]) => [-x, y, z] as const;
    const aim = aimAt({ shoulder: flip(hand.shoulder), paw: flip(hand.paw) }, [-point.x, point.y, point.z]);
    return { x: aim.x, z: -aim.z };
  };

  /** Something Koda does with foot or paws beside the scooter. */
  let doing: { what: "prop" | "helmet"; to: boolean; t: number; done(): void } | undefined;
  const act = (what: "prop" | "helmet", to: boolean) => new Promise<void>((done) => {
    settle();
    doing = { what, to, t: 0, done };
  });
  const apply = ({ what, to }: { what: "prop" | "helmet"; to: boolean }) => {
    if (what === "prop") scooter.prop(to);
    else wearing = to;
  };
  function settle() {
    if (!doing) return;
    const was = doing;
    doing = undefined;
    apply(was);
    was.done();
  }
  let wearing = false, worn = 0;
  /** The paw's way to the grip while walking beside it. */
  let led = 0;

  return {
    light: scooter.light,
    standing: scooter.standing,
    at: scooter.at,
    grip: scooter.grip,
    stand: scooter.stand,
    wait(koda, stand, reach = CLOSE) {
      const now = scooter.standing();
      if (now && Math.hypot(now.x - koda.x, now.z - koda.z) < reach) return now;
      measure();
      const place = stand ?? { x: koda.x + Math.cos(koda.yaw) * 1.1, z: koda.z - Math.sin(koda.yaw) * 1.1, yaw: koda.yaw };
      scooter.stand(place);
      return place;
    },
    beside(place) {
      const { x, z } = aside(), c = Math.cos(place.yaw), s = Math.sin(place.yaw);
      return { x: place.x - x * c - z * s, z: place.z + x * s - z * c };
    },
    deck(place) {
      measure();
      return { x: place.x + Math.sin(place.yaw) * scooter.stance, z: place.z + Math.cos(place.yaw) * scooter.stance };
    },
    prop: (down) => act("prop", down),
    helmet: (on) => act("helmet", on),
    dispose() {
      settle();
      helmet.wear(avatar.root, 0);
      scooter.root.removeFromParent();
      disposeTree(scooter.root);
    },
    step(dt, pose, { on, seat, turned, parking, still }) {
      if (on) measure();
      const turn = Math.max(-1, Math.min(1, turned / Math.max(dt, 1e-3) / 3));
      if (seat === "on") scooter.ride(pose, pose.speed, turn, dt);
      else if (seat === "led") {
        const { x, z } = aside(), c = Math.cos(pose.yaw), s = Math.sin(pose.yaw);
        scooter.lead({ x: pose.x + x * c + z * s, z: pose.z - x * s + z * c, yaw: pose.yaw }, dt);
      } else if (seat === "off") {
        settle();
        scooter.park(parking);
      } else scooter.hold();
      scooter.show(on, dt, still);

      if (doing) {
        const long = doing.what === "prop" ? PROP_TIME : HELMET_TIME;
        doing.t += dt;
        if (doing.t > long / 2) apply(doing);
        if (doing.t >= long) settle();
      }
      if (seat === "on" || seat === "boarding") wearing = true;
      else if (seat === "off") wearing = false;
      worn += (Number(wearing) - worn) * (still ? 1 : 1 - Math.exp(-dt * 11));
      if (worn < 0.01 && !wearing) worn = 0;
      helmet.wear(avatar.root, worn);
      helmet.hang(scooter.front, { y: scooter.bar.y, z: scooter.bar.z - 0.6 }, 1 - worn);
      led += (Number(seat === "led") - led) * (1 - Math.exp(-dt * 12));

      if (pose.ride <= 0.001) {
        push = Infinity;
        last = 0;
        lean = 0;
        if (doing?.what === "helmet") {
          const by = Math.sin((Math.PI * doing.t) / HELMET_TIME);
          return { arms: [{ x: -2.6, z: 0.12 }, { x: -2.6, z: -0.12 }], armsBy: smooth(by * 1.4) };
        }
        if (led < 0.02) return undefined;
        const k = doing?.what === "prop" ? doing.t / PROP_TIME : 0;
        return {
          arms: [undefined, hold(1, -1, pose, pose.y + pose.bob, pose.roll)],
          armsBy: led,
          kick: k ? { by: smooth(Math.sin(Math.PI * k) * 1.5), sweep: 0.5 - k, lift: 0.7 * Math.sin(Math.PI * k) } : undefined,
        };
      }
      /* Push while the speed is still growing, then glide a while between pushes. */
      const gaining = pose.speed > last + 0.4 * dt;
      last = pose.speed;
      push += dt;
      const ready = push > PUSH.sweep + PUSH.home + (gaining ? 0.08 : PUSH.glide);
      if (ready && seat === "on" && pose.speed > 0.35 && Math.abs(turn) < 0.5) push = 0;
      lean += (turn - lean) * Math.min(1, dt * 6);
      const kick = pushAt(push);
      const jump = pose.y + pose.bob + SCOOTER_DECK * pose.ride;
      const roll = pose.roll - lean * LEAN * pose.ride;
      const feet = jump - (kick ? KICK.dip * kick.by : 0);
      return {
        jump,
        roll,
        arms: [hold(0, -1, pose, feet, roll), hold(1, 1, pose, feet, roll)],
        armsBy: smooth(pose.ride) * (1 - pose.delight),
        kick,
      };
    },
  };
}
