import { blinkAt, glanceAt, yawnAt } from "./expression";
import { RUN, ridePace, runCycle, runPace, walkRate } from "./walk";
import { GRAVITY, springStep, type Vec3 } from "../physics";
import { pushOut, type Area, type Solid } from "./solids";

/**
 * Koda's standard moves, shared by every 3D place. A place never animates Koda
 * by hand: it asks for a move (`hopTo(stone)`, `cheer()`), and this actor
 * plays it with one small physics model:
 *
 * - jumps and hops are thrown up against gravity and land where they aim;
 * - the body is a spring that stretches on the way up, squashes on landing
 *   and bounces back; lean and head lag on springs and settle by themselves;
 * - legs step at a rate set by real ground speed, and tuck in the air;
 * - face channels (talk, point, think, delight, wave) ease in and out.
 *
 * Pure and deterministic: feed it time with `step(dt)` and draw the pose it
 * returns with `driveAvatar`. Moves that take time return a promise that
 * resolves when the move is done, so a place can chain them.
 */

/** Everything a place can ask Koda to do. New places pick from this list. */
export const ACTOR_MOVES = [
  "idle",
  "walkTo",
  "runTo",
  "run",
  "jump",
  "hopTo",
  "stumble",
  "fall",
  "getUp",
  "face",
  "lookAt",
  "restFacing",
  "talk",
  "point",
  "think",
  "nod",
  "oops",
  "cheer",
  "yay",
  "waveHello",
  "spin",
  "dance",
  "wakeStretch",
  "yawn",
  "sitDown",
  "standUp",
  "lieDown",
] as const;
export type ActorMove = (typeof ACTOR_MOVES)[number];

export interface ActorPose {
  x: number;
  /** Feet height (ground level included). */
  y: number;
  z: number;
  /** Turn about the vertical axis; 0 faces +z (the camera side). */
  yaw: number;
  /** Ground speed in units a second. */
  speed: number;
  /** 0 on foot … 1 standing on the scooter. */
  ride: number;
  /** Small up-down of each step, for drawing only. */
  bob: number;
  /** Leg and arm swing, up to a full stride for planted walking. */
  stride: number;
  /** Signed lift of the travelling foot. Omitted for the running rig. */
  swing?: number;
  /** Body pitch at the feet, positive = leaning forward. */
  lean: number;
  /** Body height scale with volume kept: >1 stretched, <1 squashed. */
  stretch: number;
  /** Head nod (positive = chin down), lagging behind the body. */
  nod: number;
  /** Head tilt sideways: thinking. */
  tilt: number;
  /** Local head turn in radians, independent of foot and navigation direction. */
  headTurn?: number;
  talk: number;
  yawn: number;
  point: number;
  delight: number;
  wave: number;
  blink: number;
  /** Upper-body twist with each step (radians), arms and shoulders counter the legs. */
  twist: number;
  /** Weight shift from foot to foot (radians, sideways). */
  roll: number;
  /** A foot hit the ground this frame, 0..1 how hard (for dust). */
  footfall: number;
  /** Koda landed this frame, 0..1 how hard (for a bigger puff). */
  landed: number;
  /** 0 standing … 1 sitting (hips on a seat, legs out in front). */
  sit: number;
  /** 0 standing … 1 lying on its back (on a bed). */
  lie: number;
  /** Fast asleep (lying, eyes shut, slow breaths). */
  asleep: boolean;
}

/**
 * How a walker gets round others on its way: a sideways step (metres a
 * second, in the world) and how much of its speed to keep (1 = all, 0 = wait).
 */
export interface Steer {
  sideX: number;
  sideZ: number;
  keep: number;
}
/** Asked every frame while walking to a goal: where am I, which way am I heading. */
export type Steering = (at: { x: number; z: number }, heading: { x: number; z: number }) => Steer | null;

export interface Actor {
  step(dt: number): ActorPose;
  /** Let something (a crowd) steer this walker round others; null = walk straight. */
  steer(by: Steering | null): void;
  /**
   * What Koda cannot walk through (furniture, buildings, walls as `area`):
   * every walking step keeps Koda's body (`radius`) out of them, sliding along
   * them, and a walk pushing straight into one stops there. Null: no solids.
   */
  solids(list: readonly Solid[] | null, options?: { radius?: number; area?: Area }): void;
  /** Pass through solids for a moment (through a doorway); off again with false. */
  ghost(on: boolean): void;
  pose(): ActorPose;
  /** Position after standing up, before the first step of the next walk. */
  walkStart(): { x: number; z: number; yaw: number };
  readonly grounded: boolean;
  /** Put Koda somewhere at once (no animation). */
  place(at: Vec3, yaw?: number): void;
  /** Breathe and blink in place; stops running and walking. */
  idle(cancelGesture?: boolean): void;
  /** Keep running the way Koda faces at `speed` units a second (0 = ease to a stop). */
  run(speed: number): void;
  /** Change pace on the current route and future trips. */
  setRunning(on: boolean): void;
  /** On a scooter (props/scooter.ts): Koda stands and glides along every walk. */
  setRiding(on: boolean): void;
  walkTo(at: Vec3, speed?: number): Promise<void>;
  /** Step backwards to a spot close by, still facing the same way. */
  backTo(at: Vec3, speed?: number): Promise<void>;
  /**
   * Walk through every point in turn without stopping at the corners (they are
   * rounded off a little), easing to a stop only at the last one.
   */
  walkPath(points: readonly Vec3[], speed?: number): Promise<void>;
  /**
   * Sit on a seat whose top is at `at` (its `y` is the seat's height): Koda
   * shuffles back onto it without turning round, then sits with the legs out.
   * Stand in front of the seat, facing away from it, first.
   */
  sitDown(at: Vec3): Promise<void>;
  /** Get up off the seat. Any walk or hop from a seat gets up first by itself. */
  standUp(): Promise<void>;
  /**
   * Lie down on a bed whose top is at `at` (its `y` is the mattress height):
   * Koda stands at the foot of the bed with its back to it, and flops back.
   * `raise`: how far the head end stays up (radians), resting on a pillow.
   */
  lieDown(at: Vec3, opts?: { raise?: number }): Promise<void>;
  /** Close the eyes and sleep (only while lying), or wake. */
  sleep(on: boolean): void;

  runTo(at: Vec3): Promise<void>;
  /** Jump straight up from the ground. False when already in the air. */
  jump(launch?: number): boolean;
  /** A ballistic hop that lands exactly on `at`, peaking `height` above the higher end. */
  hopTo(at: Vec3, height?: number, keepFacing?: boolean): Promise<void>;
  /** Trip forward and recover; slows a run for a moment. */
  stumble(): void;
  /** Trip and fall flat on the tummy; stays down (no running) until getUp or place. */
  fall(): void;
  /** Push up from a fall back onto the feet; or get up off the bed. */
  getUp(): Promise<void>;
  readonly fallen: boolean;
  /** Turn to a heading (radians). */
  face(yaw: number): Promise<void>;
  /** Turn toward a spot. */
  lookAt(at: Vec3): Promise<void>;
  /**
   * The heading Koda turns back to whenever they stand waiting (usually
   * toward the camera, so the child sees Koda's face). null = keep heading.
   */
  restFacing(yaw: number | null): void;
  /** Stay turned to this heading while standing, whatever the rest facing (someone to greet); null = as before. A walk is not held up. */
  attend(yaw: number | null): void;
  talk(on: boolean): void;
  point(on: boolean): void;
  think(seconds?: number): void;
  /** "Yes": two little nods. */
  nod(): Promise<void>;
  /** "Not quite": a small droop and a breath, never sad for long. */
  oops(): Promise<void>;
  /** A quick cheer on the move (arms up, big smile) that never stops a run. */
  yay(): Promise<void>;
  /** A happy hop with both arms up and a wave. */
  cheer(seconds?: number): Promise<void>;
  waveHello(seconds?: number): Promise<void>;
  /** A full turn on the spot with a little hop: a big win. */
  spin(): Promise<void>;
  /** Side-to-side bounces: end of a round. */
  dance(seconds?: number): Promise<void>;
  /** Just up: reach up with a yawn, bend to each side, touch the toes, then a hop. */
  wakeStretch(): Promise<void>;
  yawn(): Promise<void>;
}

const JUMP_LAUNCH = 3.7; // ~0.78 high, ~0.84 s in the air
const CHEER_LAUNCH = 2.6;
const CYCLES_PER_UNIT = 1.0;
const TURN_RATE = 9; // radians/s at most
const ARRIVE = 0.04;
/** On the scooter: how fast it comes round (radians/s), and how early it heads for the next street. */
const RIDE = { turn: 3.6, corner: 0.5 } as const;
/** Hip height above the feet: how far a seated Koda sits below the seat's top. */
const SIT_HIP = 0.44;
const SIT_TIME = 0.6;
/** The morning stretch: reach up and yawn, bend side to side, touch the toes, hop. */
const STRETCH_TIME = 3.6;
/** Lying: how far the back sits below the feet's pivot once tipped over (Koda's back, measured: 0.34). */
const LIE_BACK = 0.34;
/** How early a path turns toward its next point: corners are rounded off by this much. */
const CORNER = 0.22;

type Done = () => void;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const approach = (now: number, target: number, rate: number, dt: number) => now + (target - now) * Math.min(1, dt * rate);

type StepSurface = (from: Pick<Vec3, "x" | "z">, to: Pick<Vec3, "x" | "z">) => Vec3;

export function createActor(start: Vec3 = { x: 0, y: 0, z: 0 }, startYaw = 0, gait: "standard" | "planted" = "standard", { expressive = false, surface }: { expressive?: boolean; surface?: StepSurface } = {}): Actor {
  const planted = gait === "planted";
  let x = start.x;
  let z = start.z;
  let ground = start.y;
  let y = start.y;
  let vy = 0;
  let grounded = true;
  let yaw = startYaw;
  let targetYaw: number | null = null;
  let restYaw: number | null = null;
  let attending: number | null = null;
  let waited = 0;
  let faceDone: Done | undefined;

  /* Horizontal motion: free running, a walk target, or a hop in flight. */
  let runSpeed = 0;
  let running = false;
  let runBlend = 0;
  let riding = false;
  let rideBlend = 0;
  let turnSpeed = 0;
  let speed = 0;
  let goal: { at: Vec3; speed: number; fromY: number; total: number; done: Done; rest: Vec3[]; back?: boolean } | undefined;
  let steering: Steering | null = null;
  let solidList: readonly Solid[] | null = null;
  let solidArea: Area | undefined;
  let bodyRadius = 0.25;
  let ghosting = false;
  /** How long a walk has been pushing into something without getting anywhere. */
  let stuck = 0;
  let flight: { from: Vec3; to: Vec3; t: number; total: number; done: Done } | undefined;

  let phase = 0;
  let airBlend = 1; // 1 on the ground, 0 tucked in the air
  let stretch = { x: 1, v: 0 };
  let lean = { x: 0, v: 0 };
  let nod = { x: 0, v: 0 };
  let stumbleLeft = 0;
  let fallen = false;
  let rising: { t: number; done: Done } | undefined;

  let clock = 0;
  /* Sitting: getting onto a seat, on it, or getting up. */
  let sitAmount = 0;
  let seat: { from: { x: number; z: number }; to: Vec3; t: number; done: Done } | undefined;
  let seated: Vec3 | undefined;
  /** Where Koda got on from and on to: getting up goes back the same way (out of the bed, off the stool). */
  let perch: { from: { x: number; z: number }; to: { x: number; z: number } } | undefined;
  let seatY = 0;
  /** What the seat is for: sitting on it, or lying on it (a bed). */
  let posture: "sit" | "lie" = "sit";
  /** Lying: the head end stays up this much (radians), on a pillow. */
  let lieRaise = 0;
  let asleep = false;
  let rise: Done | undefined;
  const leaveSeat = () => {
    if (seat) {
      const done = seat.done;
      seat = undefined;
      done();
    }
    seated = undefined;
    asleep = false;
  };
  let talking = false;
  let talk = 0;
  let pointing = false;
  let point = 0;
  let thinkLeft = 0;
  let tilt = 0;
  let headTurn = 0;
  let headTilt = 0;
  let delight = 0;
  let wave = 0;

  /* Timed shows (cheer, wave, dance…): one at a time, each ends on its own. */
  let show: { kind: "cheer" | "yay" | "wave" | "dance" | "spin" | "oops" | "nod" | "stretch" | "yawn"; t: number; length: number; done: Done; spinFrom?: number; hops?: number } | undefined;
  const endShow = () => {
    const s = show;
    show = undefined;
    s?.done();
  };
  const startShow = (kind: NonNullable<typeof show>["kind"], length: number, extra: Partial<NonNullable<typeof show>> = {}) =>
    new Promise<void>((done) => {
      endShow();
      show = { kind, t: 0, length, done, ...extra };
    });

  const launch = (up: number) => {
    vy = up;
    grounded = false;
    stretch.v += up * 0.8; // push off: the body stretches up
  };

  let landedNow = 0;
  const land = () => {
    const impact = Math.max(0, -vy);
    landedNow = Math.min(1, impact / 4);
    y = ground;
    vy = 0;
    grounded = true;
    stretch.v -= impact * 1.4; // squash, then the spring bounces back
    nod.v += impact * 1.1;
  };

  let current: ActorPose;

  const actor: Actor = {
    get grounded() {
      return grounded;
    },
    get fallen() {
      return fallen;
    },
    fall() {
      if (fallen) return;
      fallen = true;
      runSpeed = 0;
      goal?.done();
      goal = undefined;
      lean.v += 6; // tripped forward
      nod.v += 3;
      endShow();
    },
    getUp() {
      /* Off the bed (or a seat): sit up and step off. */
      if (!fallen) return seat || seated || sitAmount > 0 ? actor.standUp() : Promise.resolve();
      return new Promise<void>((done) => {
        rising = { t: 0, done };
      });
    },
    place(at, newYaw = yaw) {
      perch = undefined;
      x = at.x;
      z = at.z;
      ground = y = at.y;
      vy = 0;
      grounded = true;
      yaw = newYaw;
      speed = runSpeed = 0;
      // An instant trip can check arrival before the next animation frame.
      // Replace the snapshot so callers holding the previous pose keep it.
      current = { ...current, x, y, z, yaw, speed, footfall: 0, landed: 0 };
      fallen = false;
      rising?.done();
      rising = undefined;
      lean = { x: 0, v: 0 };
      stretch = { x: 1, v: 0 };
      goal?.done();
      goal = undefined;
      flight?.done();
      flight = undefined;
    },
    idle(cancelGesture = false) {
      if (cancelGesture) {
        endShow();
        thinkLeft = 0;
      }
      runSpeed = 0;
      goal?.done();
      goal = undefined;
    },
    setRiding(on) {
      riding = planted && on;
    },
    setRunning(on) {
      running = planted && on;
    },
    run(newSpeed) {
      runSpeed = fallen ? 0 : Math.max(0, newSpeed);
      goal?.done();
      goal = undefined;
    },
    walkTo(at, walkSpeed = 2.2) {
      leaveSeat();
      runSpeed = 0;
      goal?.done();
      return new Promise<void>((done) => {
        goal = { at, speed: walkSpeed, fromY: ground, total: Math.max(1e-6, Math.hypot(at.x - x, at.z - z)), done, rest: [] };
      });
    },
    backTo(at, walkSpeed = 1) {
      const done = actor.walkTo(at, walkSpeed);
      goal!.back = true;
      return done;
    },
    walkPath(points, walkSpeed = 2.2) {
      if (points.length === 0) return Promise.resolve();
      leaveSeat();
      runSpeed = 0;
      goal?.done();
      const [first, ...rest] = points;
      return new Promise<void>((done) => {
        goal = { at: first, speed: walkSpeed, fromY: ground, total: Math.max(1e-6, Math.hypot(first.x - x, first.z - z)), done, rest };
      });
    },
    runTo(at) {
      return actor.walkTo(at, 3.4);
    },
    jump(up = JUMP_LAUNCH) {
      if (!grounded || flight) return false;
      launch(up);
      return true;
    },
    sitDown(at) {
      leaveSeat();
      goal?.done();
      goal = undefined;
      runSpeed = 0;
      posture = "sit";
      seatY = at.y;
      return new Promise<void>((done) => {
        seat = { from: { x, z }, to: at, t: 0, done };
      });
    },
    lieDown(at, opts) {
      leaveSeat();
      lieRaise = Math.max(0, Math.min(0.6, opts?.raise ?? 0));
      goal?.done();
      goal = undefined;
      runSpeed = 0;
      posture = "lie";
      seatY = at.y;
      return new Promise<void>((done) => {
        seat = { from: { x, z }, to: at, t: 0, done };
      });
    },
    sleep(on) {
      asleep = on && posture === "lie" && Boolean(seated);
    },
    standUp() {
      if (!seat && !seated && sitAmount === 0) return Promise.resolve();
      leaveSeat();
      return new Promise<void>((done) => {
        rise?.();
        rise = done;
      });
    },
    hopTo(at, height = 0.5, keepFacing = false) {
      leaveSeat();
      goal?.done();
      goal = undefined;
      runSpeed = 0;
      flight?.done();
      const apex = Math.max(y, at.y) + height;
      const up = Math.sqrt(2 * GRAVITY * (apex - y));
      const total = up / GRAVITY + Math.sqrt((2 * (apex - at.y)) / GRAVITY);
      const dx = at.x - x;
      const dz = at.z - z;
      if (keepFacing) targetYaw = null;
      else if (Math.hypot(dx, dz) > 0.01) targetYaw = Math.atan2(dx, dz);
      launch(up);
      return new Promise<void>((done) => {
        flight = { from: { x, y, z }, to: at, t: 0, total, done };
      });
    },
    stumble() {
      stumbleLeft = 0.55;
      lean.v += 7; // pitched forward
      nod.v += 4;
      stretch.v -= 1.5;
    },
    face(newYaw) {
      faceDone?.();
      targetYaw = newYaw;
      return new Promise<void>((done) => (faceDone = done));
    },
    lookAt(at) {
      return actor.face(Math.atan2(at.x - x, at.z - z));
    },
    restFacing(yaw) {
      restYaw = yaw;
    },
    attend(yaw) {
      attending = yaw;
    },
    talk(on) {
      talking = on;
    },
    point(on) {
      pointing = on;
    },
    think(seconds = 1.2) {
      thinkLeft = seconds;
    },
    nod() {
      return startShow("nod", 0.8);
    },
    oops() {
      return startShow("oops", 1.1);
    },
    yay() {
      return startShow("yay", 0.55);
    },
    cheer(seconds = 1.4) {
      return startShow("cheer", seconds);
    },
    waveHello(seconds = 1.6) {
      return startShow("wave", seconds);
    },
    spin() {
      return startShow("spin", 0.9, { spinFrom: yaw });
    },
    dance(seconds = 2.4) {
      return startShow("dance", seconds, { hops: 0 });
    },
    yawn() {
      return startShow("yawn", 3.2);
    },
    wakeStretch() {
      return startShow("stretch", STRETCH_TIME, { hops: 0 });
    },
    pose() {
      return current;
    },
    walkStart() {
      return { ...(perch?.from ?? { x, z }), yaw };
    },
    steer(by) {
      steering = by;
    },
    solids(list, options = {}) {
      solidList = list;
      solidArea = options.area;
      bodyRadius = options.radius ?? 0.25;
    },
    ghost(on) {
      ghosting = on;
    },
    step(dt) {
      clock += dt;
      landedNow = 0;
      const startedAt = { x, z };

      /* ---------- sitting ---------- */
      if (seat) {
        seat.t += dt;
        const k = Math.min(1, seat.t / SIT_TIME);
        const eased = k * k * (3 - 2 * k);
        x = seat.from.x + (seat.to.x - seat.from.x) * eased;
        z = seat.from.z + (seat.to.z - seat.from.z) * eased;
        sitAmount = eased;
        speed = 0;
        perch = { from: seat.from, to: seat.to };
        if (k >= 1) {
          seated = seat.to;
          const done = seat.done;
          seat = undefined;
          done();
        }
      } else if (seated) sitAmount = 1;
      else if (sitAmount > 0) {
        sitAmount = Math.max(0, sitAmount - dt / (SIT_TIME * 0.75));
        /* Back out the way Koda got on: the feet land where they stood, clear of the bed or seat. */
        if (perch) {
          const k = sitAmount * sitAmount * (3 - 2 * sitAmount);
          x = perch.from.x + (perch.to.x - perch.from.x) * k;
          z = perch.from.z + (perch.to.z - perch.from.z) * k;
          if (sitAmount === 0) perch = undefined;
        }
      }
      if (sitAmount === 0 && rise) {
        const done = rise;
        rise = undefined;
        done();
      }

      /* ---------- where Koda goes ---------- */
      if (seat || seated) {
        // On the seat: nothing moves Koda but the seat.
      } else if (flight) {
        flight.t += dt;
        const k = Math.min(1, flight.t / flight.total);
        x = flight.from.x + (flight.to.x - flight.from.x) * k;
        z = flight.from.z + (flight.to.z - flight.from.z) * k;
        speed = 0;
        if (k >= 1) {
          x = flight.to.x;
          z = flight.to.z;
          ground = flight.to.y;
          const done = flight.done;
          flight = undefined;
          vy = Math.min(vy, -0.1);
          land();
          done();
        }
      } else if (goal && sitAmount > 0.05) {
        // Getting up off a seat first, then the walk starts.
      } else if (goal) {
        const dx = goal.at.x - x;
        const dz = goal.at.z - z;
        const dist = Math.hypot(dx, dz);
        if (goal.back) targetYaw = null;
        else if (dist > ARRIVE) targetYaw = Math.atan2(dx, dz);
        // Ease in, and ease out over the last stretch, so steps never snap. A path eases out only before its end.
        let left = dist;
        for (let i = 0, from = goal.at; i < goal.rest.length; from = goal.rest[i], i++) left += Math.hypot(goal.rest[i].x - from.x, goal.rest[i].z - from.z);
        /* Others in the way: step aside, slow down, or wait a moment. */
        /* In a doorway (its turn at the door) it has right of way: it never stops there for others. */
        const around = dist > 1e-9 && steering && !ghosting ? steering({ x, z }, { x: dx / dist, z: dz / dist }) : null;
        const pace = ghosting ? goal.speed : riding ? ridePace(goal.speed) : running ? runPace(goal.speed) : goal.speed;
        /* Wheels slow down for a turn, and never slide sideways. */
        const bend = riding && targetYaw !== null ? Math.max(0.12, Math.cos(wrap(targetYaw - yaw))) : 1;
        const want = Math.min(pace, left * 3.2) * bend * (around ? Math.max(0, Math.min(1, around.keep)) : 1);
        /* A scooter gathers speed; feet are quick. */
        speed = approach(speed, want, riding && want > speed ? 2.2 : 6, dt);
        const move = Math.min(dist, speed * dt);
        if (dist > 1e-9) {
          x += (dx / dist) * move;
          z += (dz / dist) * move;
        }
        if (around) {
          x += around.sideX * dt;
          z += around.sideZ * dt;
          const side = Math.hypot(around.sideX, around.sideZ);
          if (side > 0.05 && speed < 0.4) speed = Math.max(speed, 0.4); // a sidestep is still walking: legs move
        }
        // Walk up or down a slope (onto a bridge, off a step): feet follow the way.
        ground = goal.fromY + (goal.at.y - goal.fromY) * Math.min(1, 1 - (dist - move) / goal.total);
        if (goal.rest.length > 0 && dist - move <= (riding ? RIDE.corner : CORNER)) {
          // Round the corner: head for the next point at once, keeping the speed.
          const next = goal.rest.shift()!;
          goal = { ...goal, at: next, fromY: ground, total: Math.max(1e-6, Math.hypot(next.x - x, next.z - z)) };
        } else if (dist - move <= ARRIVE) {
          x = goal.at.x;
          z = goal.at.z;
          speed = 0;
          const done = goal.done;
          goal = undefined;
          done();
        }
      } else {
        stumbleLeft = Math.max(0, stumbleLeft - dt);
        const want = fallen ? 0 : runSpeed * (stumbleLeft > 0 ? 0.45 : 1);
        speed = approach(speed, want, fallen ? 5 : runSpeed > 0 ? 4 : 2.6, dt);
        if (runSpeed === 0 && speed < 0.03) speed = 0;
        x += Math.sin(yaw) * speed * dt;
        z += Math.cos(yaw) * speed * dt;
      }
      if (!goal) stumbleLeft = Math.max(0, stumbleLeft - (flight ? dt : 0));

      /* ---------- solids: never through furniture, buildings or walls ---------- */
      const onFoot = !seat && !seated && sitAmount === 0 && !flight && grounded;
      if (solidList && !ghosting && onFoot && (goal || speed > 0 || runSpeed > 0)) {
        const out = pushOut({ x, z }, bodyRadius, solidList, solidArea, startedAt);
        if (out.hit) {
          x = out.x;
          z = out.z;
          /* Pushing into it and getting nowhere: the walk ends here, against it. */
          const moved = Math.hypot(x - startedAt.x, z - startedAt.z);
          stuck = moved < Math.max(0.002, speed * dt * 0.25) ? stuck + dt : 0;
          if (goal && stuck > 0.45) {
            const done = goal.done;
            goal = undefined;
            speed = 0;
            stuck = 0;
            done();
          }
        } else stuck = 0;
      }

      // Apply after crowd steering, collision resolution and corner rounding.
      if (surface && !flight && !seat && !seated) {
        const safe = surface(startedAt, { x, z });
        x = safe.x;
        z = safe.z;
        ground = safe.y;
      }

      /* ---------- turning ---------- */
      const standing = !fallen && !goal && !flight && runSpeed === 0 && speed === 0 && grounded && targetYaw === null && !show;
      waited = standing ? waited + dt : 0;
      if (attending !== null) {
        if (!goal && !fallen && runSpeed === 0 && Math.abs(wrap(attending - yaw)) > 0.01) targetYaw = attending;
      } else if (restYaw !== null && waited > 0.45 && Math.abs(wrap(restYaw - yaw)) > 0.01) targetYaw = restYaw;
      if (targetYaw !== null) {
        const diff = wrap(targetYaw - yaw);
        /* A scooter comes round in a curve: it turns in and out of a bend softly. */
        turnSpeed = riding ? approach(turnSpeed, Math.min(RIDE.turn, Math.abs(diff) * 5 + 0.15), 8, dt) : 0;
        const most = riding ? turnSpeed * dt : Math.min(Math.max(Math.abs(diff) * 10, 1.5) * dt, TURN_RATE * dt);
        const turn = Math.sign(diff) * Math.min(Math.abs(diff), most);
        yaw += turn;
        if (Math.abs(wrap(targetYaw - yaw)) < 0.002) {
          yaw = targetYaw;
          targetYaw = null;
          const done = faceDone;
          faceDone = undefined;
          done?.();
        }
      }

      /* ---------- shows ---------- */
      let waveNow = 0;
      let delightTarget = 0;
      let showLean = 0;
      let showStretch = 0;
      let showRoll = 0;
      let showTalk = 0;
      let yawn = 0;
      let lids = 0;
      let showNod = 0;
      let swayX = 0;
      if (show) {
        show.t += dt;
        const k = show.t / show.length;
        const fade = Math.max(0, 1 - k);
        switch (show.kind) {
          case "cheer":
            if (show.t === dt && grounded) launch(CHEER_LAUNCH);
            delightTarget = 1;
            waveNow = Math.sin(show.t * 7) * fade;
            break;
          case "yay":
            delightTarget = 1;
            break;
          case "wave":
            delightTarget = 0.6;
            waveNow = Math.sin(show.t * 8) * fade;
            break;
          case "spin":
            if (show.t === dt && grounded) launch(CHEER_LAUNCH);
            yaw = (show.spinFrom ?? 0) + Math.PI * 2 * (1 - (1 - Math.min(1, k)) ** 2);
            delightTarget = 1;
            break;
          case "dance": {
            const beat = Math.floor(show.t / 0.4);
            if (beat > (show.hops ?? 0) && grounded && k < 1) {
              show.hops = beat;
              launch(1.9);
            }
            swayX = Math.sin(show.t * Math.PI * 2.5) * 0.12 * fade;
            delightTarget = 1;
            waveNow = Math.sin(show.t * 6) * 0.5 * fade;
            break;
          }
          case "oops":
            showLean = -0.12 * Math.sin(Math.min(1, k) * Math.PI);
            showStretch = -0.05 * Math.sin(Math.min(1, k) * Math.PI);
            break;
          case "nod":
            if (Math.abs(Math.sin(show.t * Math.PI * 2.5)) > 0.98) nod.v += 0.6;
            break;
          case "yawn": {
            const breath = yawnAt(k);
            yawn = breath.jaw;
            lids = breath.lids;
            showNod = breath.nod;
            showLean = 0.08 * breath.nod;
            showStretch = 0.055 * yawn;
            break;
          }
          case "stretch": {
            /*
             * Good morning: arms up and tall with a big yawn, a bend to each
             * side, down to touch the toes, then a little hop, wide awake.
             */
            const t = show.t;
            const bump = (from: number, to: number) => (t > from && t < to ? Math.sin(((t - from) / (to - from)) * Math.PI) : 0);
            if (t < 2.2) {
              delightTarget = 1; // both arms up…
              waveNow = 1; // …all the way, a big reach (held, not waving)
              showStretch = 0.09 * bump(0, 1.0);
              showTalk = 0.9 * bump(0.1, 1.0); // the yawn
              showRoll = 0.28 * Math.sin(Math.max(0, t - 1.0) / 1.2 * Math.PI * 2) * (t > 1.0 ? 1 : 0);
            }
            showLean += 0.55 * bump(2.2, 3.0); // bend down to the toes
            showStretch -= 0.04 * bump(2.2, 3.0);
            if (t > 3.05 && (show.hops ?? 0) === 0 && grounded) {
              show.hops = 1;
              launch(2.2);
            }
            if (t > 3.05) delightTarget = 1;
            break;
          }
        }
        if (k >= 1) {
          if (show.kind === "spin") yaw = wrap(show.spinFrom ?? yaw);
          endShow();
          waveNow = 0;
        }
      }

      /* ---------- gravity ---------- */
      if (!grounded) {
        vy -= GRAVITY * dt;
        y += vy * dt;
        if (!flight && y <= ground) land();
      } else {
        y = ground;
      }

      /* ---------- legs and springs ---------- */
      const before = phase;
      // Shorten the last steps as Koda slows. Keep the feet moving through
      // the swing instead of freezing a shoe in midair near the destination.
      rideBlend = approach(rideBlend, riding ? 1 : 0, 9, dt);
      const sprint = running && !riding && !ghosting && grounded && goal ? Math.min(1, speed / 1.6) : 0;
      runBlend = approach(runBlend, sprint, 12, dt);
      const walkingRate = walkRate(speed);
      const runningRate = Math.min(RUN.maxRate, RUN.rate + Math.max(0, speed - 2.5));
      const rate = planted ? walkingRate + (runningRate - walkingRate) * runBlend : Math.PI * 2 * CYCLES_PER_UNIT * speed;
      if (grounded && speed > 0) phase += dt * rate * (goal?.back ? -1 : 1);
      // A foot lands every half cycle (each time the swing passes its end).
      const footfall = Math.floor((before + Math.PI / 2) / Math.PI) !== Math.floor((phase + Math.PI / 2) / Math.PI) && !riding ? Math.min(1, speed / 3) : 0;
      airBlend = approach(airBlend, grounded ? 1 : 0, 16, dt);
      // Ease the feet into the last stop without changing navigation or crowd steering.
      const remaining = planted && goal && !goal.rest.length ? Math.hypot(goal.at.x - x, goal.at.z - z) : Infinity;
      const walk = planted && grounded && speed > 0 && !sitAmount && !riding
        ? runCycle(phase, runBlend, speed, remaining - ARRIVE)
        : undefined;
      /* Riding: one foot a little before the other, and still. */
      const stride = riding ? 0.3 * rideBlend : (walk?.stride ?? Math.sin(phase) * Math.min(0.52, 0.2 * speed)) * airBlend;
      const breathe = speed < 0.05 && grounded ? Math.sin(clock * 2.1) * 0.012 : 0;
      const stretchTarget = grounded
        ? 1 - 0.025 * Math.abs(Math.cos(phase)) * Math.min(1, speed / 2) * (1 - rideBlend) + breathe + showStretch
        : 1 + Math.max(-0.06, Math.min(0.1, vy * 0.03));
      stretch = springStep(stretch, stretchTarget, dt, 260, 10);
      if (rising) {
        rising.t += dt;
        if (rising.t > 0.25 && fallen) {
          fallen = false; // push up: the lean spring swings Koda back upright
          stretch.v += 1.5;
        }
        if (rising.t > 0.9) {
          const done = rising.done;
          rising = undefined;
          done();
        }
      }
      // Down on the tummy (π/2 would be flat; a round body rests a bit short of it).
      const leanSpeed = planted ? Math.min(speed, 1.35) : speed;
      const pitch = leanSpeed * 0.045 * (1 - runBlend) + RUN.lean * runBlend;
      lean = springStep(lean, fallen ? 1.35 : pitch + showLean - sitAmount * 0.12, dt, fallen ? 60 : 120, fallen ? 9 : 16);
      nod = springStep(nod, 0, dt, 140, 12);

      /* ---------- face and arms ---------- */
      if (!grounded && !show) delightTarget = 0.3;
      delight = approach(delight, delightTarget, 6, dt);
      if (delight < 0.002 && delightTarget === 0) delight = 0;
      wave = waveNow;
      talk = approach(talk, talking ? 0.3 + 0.5 * Math.abs(Math.sin(clock * 9)) : showTalk, 20, dt);
      point = approach(point, pointing ? 1 : 0, 10, dt);
      thinkLeft = Math.max(0, thinkLeft - dt);
      tilt = approach(tilt, thinkLeft > 0 ? 0.25 : 0, 8, dt);

      if (expressive) {
        // The head leads a turn, then eases back as the feet catch up. Keep demonstrations clear.
        const free = !asleep && !sitAmount && !seat && !fallen && !show && grounded &&
          !talking && !pointing && thinkLeft === 0;
        const turn = targetYaw === null ? 0 : Math.max(-0.32, Math.min(0.32, wrap(targetYaw - yaw) * 0.65));
        const glance = free && standing && waited > 0.65 ? glanceAt(clock) : 0;
        headTurn += ((free ? turn || glance : 0) - headTurn) * (1 - Math.exp(-dt * (turn ? 16 : 8)));
        const target = asleep || sitAmount ? 0 : delight * 0.09 - glance * 0.22;
        headTilt += (target - headTilt) * (1 - Math.exp(-dt * 6));
      }

      current = {
        x: x + swayX * Math.cos(yaw),
        y: y + (posture === "sit" ? sitAmount * (seatY - SIT_HIP) : sitAmount * (seatY + LIE_BACK)),
        z: z - swayX * Math.sin(yaw),
        yaw,
        speed,
        ride: rideBlend,
        bob: walk?.bob ?? (grounded && !planted ? Math.abs(Math.sin(phase)) * 0.05 * Math.min(1, speed / 2) : 0),
        stride: stride * (1 - sitAmount),
        // The planted rig lowers the hips itself. Leave seating and jumps alone.
        swing: walk ? walk.swing * airBlend : undefined,
        lean: lean.x,
        stretch: stretch.x,
        nod: nod.x + showNod,
        tilt: tilt + headTilt,
        headTurn,
        talk,
        yawn,
        point,
        delight,
        wave,
        blink: asleep ? 1 : Math.max(lids, expressive ? blinkAt(clock) : clock % 3.7 < 0.12 ? 1 : 0),
        twist: Math.sin(phase) * 0.07 * Math.min(1, speed / 2) * airBlend * (1 - rideBlend),
        roll: Math.cos(phase) * (planted ? -0.04 : 0.04) * Math.min(1, speed / 2) * airBlend * (1 - rideBlend) + showRoll,
        footfall,
        landed: landedNow,
        sit: posture === "sit" ? sitAmount : 0,
        lie: posture === "lie" ? sitAmount * (1 - lieRaise / (Math.PI / 2)) : 0,
        asleep,
      };
      /* Asleep: slow, deep breaths. */
      if (asleep) current.stretch = 1 + Math.sin(clock * 1.6) * 0.025;
      return current;
    },
  };
  current = actor.step(0);
  return actor;
}
