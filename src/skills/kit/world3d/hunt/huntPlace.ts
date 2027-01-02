import type { Object3D, Vector3 } from "three";
import type { PlaceBuilder, PlaceContext } from "../World3D";
import type { Vec3 } from "../physics";
import { hopSeconds } from "../motion/reactions";
import type { TalkingPlace } from "../round/usePlaceRound";
import { floorRoute } from "../activities/floorRoute";
import { createActor } from "../avatar/actor";
import { driveAvatar } from "../avatar/drive";
import { pushOut, type Area, type Solid } from "../avatar/solids";
import { disposeTree } from "../avatar/loadAvatar";
import { createDust } from "../effects/dust";
import { createLeaves } from "../effects/leaves";
import type { MotionRecipe } from "../motion/recipes";
import { buildOutdoor, type Outdoor } from "../scenery";
import type { ObjectSounds } from "../sound/objectSounds";
import type { WorldSoundId } from "../sound/worldSounds";
import { buildAnimal } from "./animals";
import { mergeStill } from "./merge";
import { standIn } from "./peek";
import { soundOf } from "./soundOf";
import { thingKey, type Hidden, type Nook } from "./types";

/** What one place file returns: its scenery is already in `world.root`. */
export interface HuntScene {
  nooks: readonly Nook[];
  /** Where Koda stands, facing the child. Never in front of a nook. */
  koda: { x: number; z: number };
  camera: { at: Vec3; look: Vec3; fov: number };
  /** Round things Koda runs around (x, z and how wide). */
  solids: readonly { x: number; z: number; r: number }[];
  /** Where Koda may run. */
  area: Area;
  /** Anything of its own that moves (water). */
  update?(dt: number): void;
}
/** What a place may use. The fairness test builds a place with these alone, without a screen. */
export type HuntContext = Pick<PlaceContext, "three" | "scene" | "motion" | "motions">;
export type HuntScenery = (ctx: HuntContext, world: Outdoor) => HuntScene;

export interface HuntHandle extends TalkingPlace {
  /** The start of the game: the friends stand in a row, Koda looks away, and they run off to hide. */
  hide(): Promise<void>;
  /** Koda runs to the nook and looks in; the thing hops out and stands in the row. Resolves when it is there. */
  find(nook: string): Promise<void>;
  /** An empty nook: Koda runs over and looks, and nobody is there. */
  empty(nook: string): void;
  /** Somebody we did not ask for: Koda runs over, and it shakes its head. Resolves after that. */
  refuse(nook: string): Promise<void>;
  /** Koda looks over to a nook; `near`: runs there and points, and it rustles. */
  lookAt(nook: string, near: boolean): void;
  /** All found: Koda and the friends dance. Resolves when they stop. */
  cheer(): Promise<void>;
}

/** The shape every place is framed for: an upright phone keeps the nooks in view. */
export const HUNT_FRAME = 0.68;
/** The found friends stand in a row here, in front of the nooks. */
const ROW = { y: 0.04, z: 2.1, gap: 0.84 };
const THING = "thing:";
const RUN = 4;
const KODA_RADIUS = 0.3;
/** How far from a nook Koda may stop to look in, best first. */
const BESIDE = [0.95, 1.2, 1.5, 1.9, 2.3, 2.7];
/** How far Koda keeps from a friend's way out. */
const WAY_OUT = 0.72;

/** How high a friend jumps out, and how high when something stands in the way. */
const JUMP = { out: 1.1, over: 2.5 };

type Flat = { x: number; z: number };
/** How far a spot is from the line between two others, on the ground. */
function fromLine(p: Flat, a: Flat, b: Flat): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const along = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a.x - dx * along, p.z - a.z - dz * along);
}

/** Running off to hide: everyone on a side takes the same hops, so nobody runs into the friend in front. */
const AWAY = { hops: 3, stride: 1.7 };
/** How much room a found friend needs. */
const FRIEND_RADIUS = 0.34;
/** A hidden friend cannot keep still, which is a clue too. */
const WAITING: MotionRecipe = { motion: "sway", amount: 0.07, speed: 2.2 };
const TEASE_SECONDS = 4;

/** The whole place is near enough to hear. */
const HERE = { x: 0, z: 0 };

interface Friend {
  node: Object3D;
  /** Also the name of its call. */
  kind: Hidden["thing"]["kind"];
  /** Turning round in the air: how fast (radians a second). */
  spin?: number;
  /** Found, or not hidden yet. */
  out: boolean;
  spot: Vector3;
  turn: number;
}

/** On an upright screen the pictures sit at the foot: the view moves up this share of its height. */
const LIFT = 0.15;

/** The nook a tapped id belongs to. */
export const nookOf = (id: string): string => id.replace(THING, "");

/** Turns a place's scenery and one dealt hunt into a playable scene. Every place shares this. */
export function huntPlace(scenery: HuntScenery, hunt: readonly Hidden[], sounds?: Pick<ObjectSounds, "play" | "update" | "stop">): PlaceBuilder<HuntHandle> {
  return (ctx) => {
    const { three, scene, camera, motion, avatar, motions, reactions } = ctx;
    /* Everything still is joined into a few meshes; what moves or can be tapped stays itself. */
    const moving = new Set<Object3D>();
    const noted: typeof motions = Object.assign(Object.create(motions) as typeof motions, {
      add: (...[object, ...rest]: Parameters<typeof motions.add>) => {
        moving.add(object);
        motions.add(object, ...rest);
      },
    });
    const world = buildOutdoor(three, scene, noted);
    const { root } = world;
    const place = scenery({ ...ctx, motions: noted }, world);
    const nooks = new Map(place.nooks.map((nook) => [nook.id, nook]));
    for (const { cover } of place.nooks) moving.add(cover);
    mergeStill(three, root, moving);
    for (const object of moving) mergeStill(three, object, moving);

    const hear = (id: WorldSoundId) => void sounds?.play(id, HERE);

    const hidden = new Map<string, Friend>();
    for (const { thing, nook, show } of hunt) {
      const at = nooks.get(nook);
      if (!at) continue;
      const node = buildAnimal(three, thing);
      node.name = thingKey(thing);
      root.add(node);
      standIn(three, node, at, show);
      mergeStill(three, node);
      hidden.set(nook, { node, kind: thing.kind, out: false, spot: node.position.clone(), turn: node.rotation.y });
      motions.add(node, WAITING, { phase: hidden.size * 1.7 });
    }

    root.add(avatar.root);
    const koda = createActor({ x: place.koda.x, y: 0, z: place.koda.z }, 0);
    koda.restFacing(0);
    const dust = createDust(three, root);
    const leaves = createLeaves(three, root, motion);
    const sparkles = createDust(three, root, "#f3e8ff");

    /* Koda seeks: one errand at a time, in the order the child tapped. */
    let gone = false;
    let errands = 0;
    let queue: Promise<void> = Promise.resolve();
    /** Waiting on the scene's own clock, so a paused scene waits too. */
    const waits = new Set<{ left: number; done(): void }>();
    const pause = (ms: number) => new Promise<void>((done) => void waits.add({ left: ms / 1000, done }));
    /* Each friend's place in the row follows where it hid, left to right, so their ways out never cross. */
    const inRow = hunt.filter((h) => h.wanted && nooks.has(h.nook)).map((h) => h.nook).sort((a, b) => nooks.get(a)!.edge.x - nooks.get(b)!.edge.x);
    const rowSpot = (id: string): Vec3 => ({ x: (inRow.indexOf(id) - (inRow.length - 1) / 2) * ROW.gap, y: ROW.y, z: ROW.z });
    /** What Koda runs around: the pots and logs, and every friend where it is now. */
    const inTheWay = (): Solid[] => [...place.solids, ...[...hidden.values()].map(({ node }) => ({ x: node.position.x, z: node.position.z, r: FRIEND_RADIUS }))];
    /** Where Koda stands to look into a nook: close by, in nobody's place, and clear of the friend's way out. */
    const besideNook = (nook: Nook): Flat => {
      const { x, z } = koda.pose();
      const from = hidden.get(nook.id)?.node.position ?? nook.edge;
      const to = inRow.includes(nook.id) ? rowSpot(nook.id) : from;
      const solids = inTheWay();
      let best = { x, z };
      let least = Infinity;
      for (const far of BESIDE) for (let i = 0; i < 24; i++) {
        const turn = (i / 24) * Math.PI * 2;
        const spot = { x: nook.edge.x + Math.cos(turn) * far, z: nook.edge.z + Math.sin(turn) * far };
        if (pushOut(spot, KODA_RADIUS, solids, place.area).hit) continue;
        const short = Math.max(0, WAY_OUT - fromLine(spot, from, to));
        const cost = short * 20 + far * 1.5 + Math.hypot(spot.x - x, spot.z - z);
        if (cost < least) [best, least] = [spot, cost];
      }
      return best;
    };
    /** A friend with a pot or another friend in its way jumps right over. */
    const clearJump = (friend: Friend): number => {
      const from = friend.node.position;
      const to = rowSpot([...hidden].find(([, f]) => f === friend)![0]);
      const over = inTheWay().some((s) => "r" in s && Math.hypot(s.x - from.x, s.z - from.z) > 0.75 && fromLine(s, from, to) < s.r + FRIEND_RADIUS);
      return over ? JUMP.over : JUMP.out;
    };
    const run = async (to: { x: number; z: number }) => {
      if (!motion) return koda.place({ x: to.x, y: 0, z: to.z }, koda.pose().yaw);
      await koda.walkPath(floorRoute(koda.pose(), to, { solids: inTheWay(), area: place.area, radius: KODA_RADIUS }), RUN);
    };
    const facing = (nook: Nook) => {
      const { x, z } = koda.pose();
      return Math.atan2(nook.edge.x - x, nook.edge.z - z);
    };
    const goHome = async () => {
      await run(place.koda);
      if (errands || gone) return;
      koda.restFacing(0);
      await koda.face(0);
    };
    const errand = (work: () => Promise<void>): Promise<void> => {
      errands++;
      const mine = queue.then(async () => {
        if (!gone) await work();
        errands--;
        if (!errands && !gone) void goHome();
      });
      queue = mine.catch(() => {});
      return mine;
    };
    /** Koda runs beside a nook and bends to look in. */
    const visit = async (nook: Nook) => {
      koda.restFacing(null);
      await run(besideNook(nook));
      if (gone) return;
      const yaw = facing(nook);
      koda.restFacing(yaw);
      await koda.face(yaw);
      if (motion) await koda.nod();
    };

    camera.position.set(place.camera.at.x, place.camera.at.y, place.camera.at.z);
    camera.lookAt(place.camera.look.x, place.camera.look.y, place.camera.look.z);
    camera.fov = place.camera.fov;
    camera.updateProjectionMatrix();

    let framed = 0;
    const lift = () => {
      const { aspect } = camera;
      if (aspect === framed) return;
      framed = aspect;
      if (aspect < 1) camera.setViewOffset(aspect * 1000, 1000, 0, LIFT * 1000, aspect * 1000, 1000);
      else camera.clearViewOffset();
    };

    let clock = 0;
    let tease = TEASE_SECONDS;
    const rustle = (id: string) => {
      const nook = nooks.get(id);
      if (!nook || reactions.busy(nook.cover)) return;
      hear("rustle");
      leaves.fall({ x: nook.edge.x, y: nook.edge.y + 0.5, z: nook.edge.z }, 0.3, 6);
      void reactions.react(nook.cover, { move: "wiggle" });
    };

    return {
      frame: HUNT_FRAME,
      orbit: { target: place.camera.look, yawLimit: 0.45, minPitch: 0.04, maxPitch: 0.45, zoom: { min: 1, max: 1.8 } },
      pickables() {
        const ids = new Map<string, Object3D>();
        for (const nook of nooks.values()) ids.set(nook.id, nook.cover);
        for (const [id, { node, out }] of hidden) if (!out) ids.set(THING + id, node);
        return ids;
      },
      // A thing is small beside what hides it: a tap near it means the thing.
      backdrops: () => new Set(nooks.keys()),
      async hide() {
        if (!motion || !hidden.size) return;
        const friends = [...hidden.values()];
        errands++;
        koda.place({ x: 0, y: 0, z: 0.35 }, 0);
        friends.forEach((friend, i) => {
          friend.out = true;
          motions.remove(friend.node);
          friend.node.position.set((i - (friends.length - 1) / 2) * ROW.gap, ROW.y, ROW.z);
          friend.node.rotation.set(0, 0, 0);
          void reactions.react(friend.node, { move: "hop", height: 0.35 });
        });
        void koda.waveHello(1);
        await pause(1300);
        if (gone) return;
        koda.restFacing(Math.PI);
        await koda.face(Math.PI);
        await Promise.all(friends.map(async ({ node }) => {
          const side = node.position.x < 0 ? -1 : 1;
          for (let hop = 0; hop < AWAY.hops && !gone; hop++) {
            await reactions.react(node, { move: "hopTo", to: { x: node.position.x + side * AWAY.stride, y: ROW.y, z: ROW.z }, height: 0.45, face: true });
          }
        }));
        if (gone) return;
        friends.forEach((friend, i) => {
          friend.node.position.copy(friend.spot);
          friend.node.rotation.set(0, friend.turn, 0);
          friend.out = false;
          void reactions.react(friend.node, { move: "pop", from: 0.5 });
          motions.add(friend.node, WAITING, { phase: i * 1.7 });
        });
        for (const id of hidden.keys()) rustle(id);
        koda.restFacing(0);
        await koda.face(0);
        errands--;
        if (!errands && !gone) void goHome();
      },
      find(id) {
        const nook = nooks.get(id);
        const found = hidden.get(id);
        if (!nook || !found || found.out) return Promise.resolve();
        found.out = true;
        rustle(id);
        return errand(async () => {
          await visit(nook);
          const { node } = found;
          motions.remove(node, true);
          dust.puff(node.position.x, 0.1, node.position.z, 0.5);
          void koda.cheer(0.9);
          const height = clearJump(found);
          hear("leap");
          hear(soundOf(found.kind));
          // Once round in the air, to land facing the child.
          if (motion) found.spin = (Math.PI * 2 - node.rotation.y) / hopSeconds(height);
          await reactions.react(node, { move: "hopTo", to: rowSpot(id), height });
          found.spin = undefined;
          if (gone) return;
          node.rotation.set(0, 0, 0);
          hear("land");
          if (motion) sparkles.puff(node.position.x, 0.25, node.position.z, 1);
          await reactions.react(node, { move: "pop", from: 0.75 });
          if (!gone) motions.add(node, { motion: "breathe" });
        });
      },
      empty(id) {
        const nook = nooks.get(id);
        rustle(id);
        if (!nook || errands) return; // a child tapping everywhere does not send Koda everywhere
        void errand(async () => {
          await visit(nook);
          if (motion) await koda.oops();
        });
      },
      refuse(id) {
        const nook = nooks.get(id);
        const found = hidden.get(id);
        if (!nook || !found || found.out) return Promise.resolve();
        return errand(async () => {
          await visit(nook);
          await reactions.react(found.node, { move: "shake" });
        });
      },
      lookAt(id, near) {
        const nook = nooks.get(id);
        if (!nook || errands) return;
        void errand(async () => {
          if (near) await visit(nook);
          else {
            koda.restFacing(null);
            await koda.face(facing(nook));
          }
          if (gone) return;
          if (near) rustle(id);
          koda.point(true);
          await pause(motion ? 1300 : 0);
          koda.point(false);
        });
      },
      cheer() {
        return errand(async () => {
          await run(place.koda);
          koda.restFacing(0);
          await koda.face(0);
          // Everyone dances, each in turn hopping and twirling.
          hear("dance");
          [...hidden.values()].filter((friend) => friend.out).forEach(({ node }, i) => void pause(i * 110).then(async () => {
            const friend = [...hidden.values()].find((f) => f.node === node)!;
            for (let n = 0; n < 3 && !gone; n++) {
              if (motion && n === 1) friend.spin = (Math.PI * 2) / hopSeconds(0.55);
              await reactions.react(node, { move: "hop", height: n === 1 ? 0.55 : 0.4 });
              friend.spin = undefined;
              node.rotation.set(0, 0, 0);
            }
          }));
          await koda.dance(1.8);
        });
      },
      talk: (on) => koda.talk(on),
      focus() {
        const { x, y, z } = koda.pose();
        return { x, y, z };
      },
      update(dt) {
        lift();
        for (const wait of [...waits]) {
          wait.left -= dt;
          if (wait.left > 0) continue;
          waits.delete(wait);
          wait.done();
        }
        clock += dt;
        world.update(dt, clock);
        place.update?.(dt);
        tease -= dt;
        if (tease <= 0 && motion) {
          tease = TEASE_SECONDS * (0.7 + Math.random() * 0.6);
          const waiting = [...hidden.values()].filter(({ out, node }) => !out && !reactions.busy(node));
          const one = waiting[Math.floor(Math.random() * waiting.length)];
          if (one) void reactions.react(one.node, { move: "squash" });
          // Now and then the one that wriggles also calls, for a child who listens.
          if (one && !errands && Math.random() < 0.35) hear(soundOf(one.kind));
        }
        for (const { node, spin } of hidden.values()) if (spin) node.rotation.y += spin * dt;
        sounds?.update(HERE);
        dust.update(dt);
        sparkles.update(dt);
        leaves.update(dt);
        const pose = koda.step(dt);
        if (pose.footfall) {
          dust.puff(pose.x, 0.02, pose.z, 0.25);
          hear("step");
        }
        driveAvatar(avatar, pose);
      },
      dispose() {
        gone = true;
        waits.forEach((wait) => wait.done());
        waits.clear();
        camera.clearViewOffset();
        koda.idle(true);
        sounds?.stop();
        dust.dispose();
        sparkles.dispose();
        leaves.dispose();
        root.remove(avatar.root);
        scene.remove(root);
        scene.fog = null;
        disposeTree(root);
      },
    };
  };
}
