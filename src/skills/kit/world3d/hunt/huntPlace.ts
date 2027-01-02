import type { Object3D, Vector3 } from "three";
import type { PlaceBuilder, PlaceContext } from "../World3D";
import type { Vec3 } from "../physics";
import type { TalkingPlace } from "../round/usePlaceRound";
import { floorRoute } from "../activities/floorRoute";
import { createActor } from "../avatar/actor";
import { driveAvatar } from "../avatar/drive";
import type { Area } from "../avatar/solids";
import { disposeTree } from "../avatar/loadAvatar";
import { createDust } from "../effects/dust";
import { createLeaves } from "../effects/leaves";
import type { MotionRecipe } from "../motion/recipes";
import { buildOutdoor, type Outdoor } from "../scenery";
import { buildAnimal } from "./animals";
import { standIn } from "./peek";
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
  find(nook: string, slot: number, of: number): Promise<void>;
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
const ROW = { y: 0.04, z: 2.1, gap: 0.64 };
const THING = "thing:";
const RUN = 4;
const KODA_RADIUS = 0.3;
/** How far beside a nook Koda stops, so what comes out is still seen. */
const BESIDE = 0.95;
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Out of sight on either side, for running off to hide. */
const AWAY_X = 4.6;
/** A hidden friend cannot keep still, which is a clue too. */
const WAITING: MotionRecipe = { motion: "sway", amount: 0.07, speed: 2.2 };
const TEASE_SECONDS = 4;

interface Friend {
  node: Object3D;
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
export function huntPlace(scenery: HuntScenery, hunt: readonly Hidden[]): PlaceBuilder<HuntHandle> {
  return (ctx) => {
    const { three, scene, camera, motion, avatar, motions, reactions } = ctx;
    const world = buildOutdoor(three, scene, motions);
    const { root } = world;
    const place = scenery(ctx, world);
    const nooks = new Map(place.nooks.map((nook) => [nook.id, nook]));

    const hidden = new Map<string, Friend>();
    for (const { thing, nook, show } of hunt) {
      const at = nooks.get(nook);
      if (!at) continue;
      const node = buildAnimal(three, thing);
      node.name = thingKey(thing);
      root.add(node);
      standIn(three, node, at, show);
      hidden.set(nook, { node, out: false, spot: node.position.clone(), turn: node.rotation.y });
      motions.add(node, WAITING, { phase: hidden.size * 1.7 });
    }

    root.add(avatar.root);
    const koda = createActor({ x: place.koda.x, y: 0, z: place.koda.z }, 0);
    koda.restFacing(0);
    const dust = createDust(three, root);
    const leaves = createLeaves(three, root, motion);

    /* Koda seeks: one errand at a time, in the order the child tapped. */
    let gone = false;
    let errands = 0;
    let queue: Promise<void> = Promise.resolve();
    const run = async (to: { x: number; z: number }) => {
      if (!motion) return koda.place({ x: to.x, y: 0, z: to.z }, koda.pose().yaw);
      await koda.walkPath(floorRoute(koda.pose(), to, { solids: place.solids, area: place.area, radius: KODA_RADIUS }), RUN);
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
      const side = nook.edge.x > koda.pose().x ? -1 : 1;
      koda.restFacing(null);
      await run({ x: nook.edge.x + side * BESIDE, z: nook.edge.z + 0.45 });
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
        await Promise.all(friends.map(async ({ node }, i) => {
          await pause(i * 130);
          const side = node.position.x < 0 || (node.position.x === 0 && i % 2) ? -1 : 1;
          for (const step of [0.4, 0.75, 1]) {
            if (gone) return;
            const x = node.position.x + (side * AWAY_X - node.position.x) * step;
            await reactions.react(node, { move: "hopTo", to: { x, y: ROW.y, z: ROW.z - step * 1.2 }, height: 0.45, face: true });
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
      find(id, slot, of) {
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
          await reactions.react(node, { move: "hopTo", to: { x: (slot - (of - 1) / 2) * ROW.gap, y: ROW.y, z: ROW.z }, height: 1.1 });
          if (gone) return;
          node.rotation.set(0, 0, 0);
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
          // Everyone dances.
          [...hidden.values()].filter((friend) => friend.out).forEach(({ node }, i) => void pause(i * 110).then(async () => {
            for (let n = 0; n < 3 && !gone; n++) await reactions.react(node, { move: "hop", height: 0.4 });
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
        clock += dt;
        world.update(dt, clock);
        place.update?.(dt);
        tease -= dt;
        if (tease <= 0 && motion) {
          tease = TEASE_SECONDS * (0.7 + Math.random() * 0.6);
          const waiting = [...hidden.values()].filter(({ out, node }) => !out && !reactions.busy(node));
          const one = waiting[Math.floor(Math.random() * waiting.length)];
          if (one) void reactions.react(one.node, { move: "squash" });
        }
        dust.update(dt);
        leaves.update(dt);
        const pose = koda.step(dt);
        if (pose.footfall) dust.puff(pose.x, 0.02, pose.z, 0.25);
        driveAvatar(avatar, pose);
      },
      dispose() {
        gone = true;
        camera.clearViewOffset();
        koda.idle(true);
        dust.dispose();
        leaves.dispose();
        root.remove(avatar.root);
        scene.remove(root);
        scene.fog = null;
        disposeTree(root);
      },
    };
  };
}
