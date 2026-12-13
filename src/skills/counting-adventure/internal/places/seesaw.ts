import type { Mesh, Object3D, Sprite } from "three";
import type { PlaceBuilder } from "../../../kit/world3d/World3D";
import type { TalkingPlace } from "../../../kit/world3d/round/usePlaceRound";
import type { Vec3 } from "../../../kit/world3d/physics";
import { createActor } from "../../../kit/world3d/avatar/actor";
import { driveAvatar } from "../../../kit/world3d/avatar/drive";
import { disposeTree } from "../../../kit/world3d/avatar/loadAvatar";
import { numberBadge } from "../../../kit/world3d/effects/badge";
import { createDust } from "../../../kit/world3d/effects/dust";
import { pairSlots } from "../../../kit/world3d/pictures/pairs";
import { buildCritter } from "../../../kit/world3d/props/critter";
import { buildSeesaw, tipAngle } from "../../../kit/world3d/props/seesaw";
import { createScriptPlayer } from "../../../kit/world3d/sequence/script";
import { buildOutdoor } from "../../../kit/world3d/scenery";
import type { SeesawLayout, Side } from "./seesawLayout";

export interface SeesawHandle extends TalkingPlace {
  /** The child counted a bunny: it hops and gets a ring, with its number if `numbers`. */
  count(id: string, n: number, numbers: boolean): void;
  /** A bunny answers a tap that counts nothing. */
  wiggle(id: string): void;
  /** Koda shows which side to count. */
  pointAt(side: Side): void;
  /** Everyone hops onto the seesaw, the stands drop and it tips. Resolves once it has settled. */
  tip(): Promise<void>;
  /** Everyone stands in two lines, one to one. `each` runs as each pair meets; without it they go together. */
  pairUp(each?: (n: number) => Promise<void>): Promise<void>;
  cheer(): void;
  /** Everyone back on the grass, nothing counted. */
  reset(): void;
}

export const TEAM = { left: { scarf: "#e0456f", badge: "#c9335f" }, right: { scarf: "#2a93cf", badge: "#1f7cb4" } } as const;

const SEESAW_Z = -1.75;
const KODA: Vec3 = { x: 0, y: 0, z: -0.55 };
/** Where Koda watches the seesaw tip from: in front, so the middle of the plank shows. */
const WATCH: Vec3 = { x: 0, y: 0, z: 1.7 };
/** Beside the two lines, clear of even the longest. */
const ASIDE: Vec3 = { x: -3.5, y: 0, z: 1.4 };
/** The whole park, and closer in on the seesaw for the moment it tips. */
const PARK = { at: { x: 0, y: 0.6, z: 0.5 }, zoom: 1 };
const CLOSE = { at: { x: 0, y: 0.85, z: -1 }, zoom: 1.3 };
/** Big enough for a small finger on a phone; smaller on the seesaw, so eight fit in a box. */
const SIZE = 1.28;
const ABOARD = 0.82;
const PAIRS = { center: { x: 0, y: 0, z: 1.3 }, spacing: 0.86, gap: 1.75 };
const BADGE_SIZE = 0.36;
const STAGGER = 0.12;

interface Bunny {
  side: Side;
  index: number;
  node: Object3D;
  home: Vec3;
  ring: Mesh;
  badge?: Sprite;
}

/**
 * A playground with a big seesaw: rose scarves wait on the left, sky scarves on
 * the right, and stands hold the plank level. It is let go only for an answer
 * that is already right, so the seesaw proves it and never gives it away.
 */
export function buildSeesawPark(layout: SeesawLayout): PlaceBuilder<SeesawHandle> {
  return ({ three, scene, camera, motion, avatar, motions, reactions, view }) => {
    const world = buildOutdoor(three, scene, motions);
    const { root, add } = world;

    const seesaw = buildSeesaw(three, add);
    seesaw.root.position.z = SEESAW_Z;
    root.add(seesaw.root);

    /* A mown patch under each group, so the two groups read as two. */
    for (const [x, color] of [[-2.12, "#a3d67c"], [2.12, "#a3d67c"]] as const) {
      const patch = add(root, new three.CylinderGeometry(1, 1, 0.02, 36), color, x, 0.012, 1.2);
      patch.scale.set(1.9, 1, 1.85);
      patch.castShadow = false;
    }

    /* The bunnies. */
    const bunnies = new Map<string, Bunny>();
    for (const side of ["left", "right"] as const) {
      layout[side].forEach((home, index) => {
        const { root: node, body } = buildCritter(three, add, { scarf: TEAM[side].scarf });
        node.position.set(home.x, home.y, home.z);
        node.scale.setScalar(SIZE);
        root.add(node);
        motions.add(body, { motion: "breathe", amount: 0.025, speed: 1.6 }, { phase: home.x * 1.7 + home.z });
        const ring = add(root, new three.TorusGeometry(0.36, 0.05, 8, 28), TEAM[side].scarf, home.x, 0.05, home.z + 0.02);
        ring.rotation.x = Math.PI / 2;
        ring.castShadow = false;
        ring.visible = false;
        bunnies.set(`${side}-${index}`, { side, index, node, home, ring });
      });
    }
    const team = (side: Side) => [...bunnies.values()].filter((b) => b.side === side);
    const dropBadge = (b: Bunny) => {
      if (!b.badge) return;
      reactions.finish(b.badge);
      b.badge.parent?.remove(b.badge);
      disposeTree(b.badge);
      b.badge = undefined;
    };
    const showBadge = (b: Bunny, n: number) => {
      dropBadge(b);
      b.badge = numberBadge(three, n, TEAM[b.side].badge, BADGE_SIZE);
      // On the chest: at its feet it would cover the head of the bunny in front.
      b.badge.position.set(0, 0.36, 0.24);
      b.node.add(b.badge);
      void reactions.react(b.badge, { move: "pop", from: 0.4 });
    };

    /* A lane under two partners. A bunny with no partner has no lane. */
    const longest = Math.min(layout.left.length, layout.right.length);
    const links = Array.from({ length: longest }, () => {
      const link = add(root, new three.BoxGeometry(0.68, 0.02, PAIRS.gap + 0.8), "#b9a2f7", 0, 0.03, 0);
      link.castShadow = false;
      link.visible = false;
      return link;
    });

    root.add(avatar.root);
    const koda = createActor(KODA, 0);
    koda.restFacing(0);

    camera.position.set(0, 5.5, 8.4);
    camera.lookAt(PARK.at.x, PARK.at.y, PARK.at.z);
    camera.fov = 42.5;
    camera.updateProjectionMatrix();

    const dust = createDust(three, root);
    const script = createScriptPlayer({ names: new Map(), actors: new Map([["koda", koda]]), space: root, motions, reactions, motion });
    const pause = (seconds: number) => script.play([{ wait: seconds }]);

    let clock = 0;
    let round = 0; // goes up on reset and dispose, so the old try's late steps stop
    let lined = false;

    /** Hand a bunny to another parent without it moving on screen. */
    const hand = (b: Bunny, to: Object3D) => {
      reactions.finish(b.node);
      scene.updateMatrixWorld(true);
      to.attach(b.node);
      b.ring.visible = false;
    };
    const hop = async (b: Bunny, to: Vec3, height: number) => {
      await reactions.react(b.node, { move: "hopTo", to, height });
    };
    const clearLinks = () => {
      for (const link of links) {
        reactions.finish(link);
        link.visible = false;
      }
    };
    const level = () => {
      reactions.finish(seesaw.plank);
      seesaw.plank.rotation.z = 0;
      for (const hold of seesaw.holds) {
        reactions.finish(hold);
        hold.position.y = 0;
        hold.visible = true;
      }
    };

    const look = (shot: typeof PARK) => {
      if (motion) view.flyTo(shot.at, shot.zoom);
    };

    const handle: SeesawHandle = {
      pickables: () => new Map([...bunnies].map(([id, b]) => [id, b.node])),
      orbit: {
        target: PARK.at,
        yawLimit: 0.35,
        minPitch: 0.3,
        maxPitch: 0.95,
        zoom: { min: 1, max: CLOSE.zoom },
        bounds: { minX: -1.5, maxX: 1.5, minZ: CLOSE.at.z, maxZ: 0.6 },
      },
      count(id, n, numbers) {
        const b = bunnies.get(id);
        if (!b) return;
        b.ring.visible = true;
        void reactions.react(b.ring, { move: "pop", from: 0.5 });
        void reactions.react(b.node, { move: "hop", height: 0.28 });
        if (numbers) showBadge(b, n);
      },
      wiggle(id) {
        const b = bunnies.get(id);
        if (b && !reactions.busy(b.node)) void reactions.react(b.node, { move: "wiggle" });
      },
      pointAt(side) {
        script.cancel();
        void script.play([
          { act: "walkTo", to: { x: side === "left" ? -0.55 : 0.55, y: 0, z: KODA.z }, speed: 2.4 },
          { act: "point", on: true },
          { wait: 1.6 },
          { act: "point", on: false },
        ]);
        for (const b of team(side)) if (!reactions.busy(b.node)) void reactions.react(b.node, { move: "wiggle" });
      },
      async tip() {
        const mine = round;
        script.cancel();
        koda.point(false);
        clearLinks();
        level();
        void script.play([{ act: "walkTo", to: WATCH, speed: 2.6 }]);
        look(CLOSE);
        await Promise.all(
          (["left", "right"] as const).flatMap((side) => {
            const mates = team(side);
            const seats = seesaw.seats(mates.length);
            return mates.map(async (b, i) => {
              await pause(i * STAGGER);
              if (mine !== round) return;
              dropBadge(b);
              hand(b, seesaw[side]);
              b.node.scale.setScalar(ABOARD);
              b.node.rotation.set(0, 0, 0);
              await hop(b, seats[i], 1.1);
            });
          }),
        );
        if (mine !== round) return;
        await pause(0.2);
        if (mine !== round) return;
        /* Let go: the stands drop, and the plank finds its own way down. */
        for (const hold of seesaw.holds) void reactions.react(hold, { move: "sink", depth: 1.4 }).then(() => mine === round && (hold.visible = false));
        const angle = tipAngle(layout.left.length, layout.right.length);
        if (angle === 0 && motion) seesaw.plank.rotation.z = 0.05; // wobbles, then settles level
        await reactions.react(seesaw.plank, { move: "balance", angle });
        if (mine !== round) return;
        if (angle !== 0) dust.puff(angle > 0 ? -2.45 : 2.45, 0.02, SEESAW_Z + 0.4, 0.5);
        await pause(0.4);
      },
      async pairUp(each) {
        const mine = round;
        script.cancel();
        koda.point(false);
        clearLinks();
        look(PARK);
        // From the watching spot Koda steps aside, never back up the hill: that would show only the back.
        if (koda.pose().z > 0) void script.play([{ act: "walkTo", to: ASIDE, speed: 3.4 }, { act: "face", yaw: 0 }]);
        const slots = pairSlots(layout.left.length, layout.right.length, PAIRS);
        const left = team("left");
        const right = team("right");
        const stand = async (b: Bunny | undefined, to: Vec3 | undefined, i: number) => {
          if (!b || !to || mine !== round) return;
          dropBadge(b);
          hand(b, root);
          b.node.rotation.set(0, 0, 0);
          b.node.scale.setScalar(SIZE);
          await hop(b, to, 0.6);
          if (mine === round) showBadge(b, i + 1);
        };
        const meet = async (i: number) => {
          await Promise.all([stand(left[i], slots.back[i], i), stand(right[i], slots.front[i], i)]);
          if (mine !== round || i >= slots.pairs) return;
          links[i].position.set(slots.back[i].x, 0.03, PAIRS.center.z);
          links[i].visible = true;
          await reactions.react(links[i], { move: "pop", from: 0.2 });
        };
        const longer = Math.max(left.length, right.length);
        /* Those still on the grass step aside first, so nobody lands on them. */
        if (each) {
          await Promise.all(
            [...bunnies.values()].map((b) => hop(b, { x: b.side === "left" ? -3.35 + (b.index % 4) * 0.42 : 3.35 - (b.index % 4) * 0.42, y: 0, z: -0.8 + Math.floor(b.index / 4) * 0.45 }, 0.3)),
          );
          for (const b of bunnies.values()) {
            b.ring.visible = false;
            dropBadge(b);
          }
          for (let i = 0; i < longer && mine === round; i++) {
            await meet(i);
            if (mine === round) await each(i + 1);
          }
        } else {
          await Promise.all(Array.from({ length: longer }, (_, i) => pause(i * STAGGER).then(() => meet(i))));
        }
        if (mine !== round) return;
        level();
        lined = true;
        if (!slots.leftover) return;
        const { line, from } = slots.leftover;
        await Promise.all((line === "back" ? left : right).slice(from).map((b) => reactions.react(b.node, { move: "wiggle" })));
      },
      cheer() {
        script.cancel();
        void script.play([{ act: "face", yaw: 0 }, { act: "cheer", seconds: 1.6 }]);
      },
      reset() {
        round += 1;
        lined = false;
        script.cancel();
        koda.point(false);
        look(PARK);
        clearLinks();
        level();
        for (const b of bunnies.values()) {
          dropBadge(b);
          hand(b, root);
          reactions.finish(b.ring);
          b.node.position.set(b.home.x, b.home.y, b.home.z);
          b.node.rotation.set(0, 0, 0);
          b.node.scale.setScalar(SIZE);
        }
      },
      talk(on) {
        koda.talk(on);
      },
      focus() {
        const p = koda.pose();
        return { x: p.x, y: p.y, z: p.z };
      },
      keepClear: () => (lined ? [...bunnies.values()].flatMap((b) => [{ x: b.node.position.x, y: 0, z: b.node.position.z + 0.3 }, { x: b.node.position.x, y: 0.95, z: b.node.position.z }]) : []),
      update(dt) {
        clock += dt;
        world.update(dt, clock);
        dust.update(dt);
        script.update(dt);
        const pose = koda.step(dt);
        if (pose.footfall) dust.puff(pose.x, 0.02, pose.z, 0.25);
        driveAvatar(avatar, pose);
      },
      dispose() {
        round += 1;
        script.cancel();
        dust.dispose();
        root.remove(avatar.root);
        scene.remove(root);
        scene.fog = null;
        disposeTree(root);
      },
    };
    return handle;
  };
}
