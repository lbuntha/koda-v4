import type { Group, Object3D, Sprite } from "three";
import type { PlaceBuilder } from "../../../kit/world3d/World3D";
import type { TalkingPlace } from "../../../kit/world3d/round/usePlaceRound";
import type { Vec3 } from "../../../kit/world3d/physics";
import { createActor } from "../../../kit/world3d/avatar/actor";
import { driveAvatar } from "../../../kit/world3d/avatar/drive";
import { disposeTree } from "../../../kit/world3d/avatar/loadAvatar";
import { numberBadge } from "../../../kit/world3d/effects/badge";
import { createDust } from "../../../kit/world3d/effects/dust";
import { createLeaves } from "../../../kit/world3d/effects/leaves";
import type { MotionRecipe } from "../../../kit/world3d/motion/recipes";
import { buildBasket } from "../../../kit/world3d/props/basket";
import { buildMango } from "../../../kit/world3d/props/mango";
import { buildFruitTree, buildLeafClump } from "../../../kit/world3d/props/fruitTree";
import { createScriptPlayer } from "../../../kit/world3d/sequence/script";
import { buildOutdoor } from "../../../kit/world3d/scenery";
import { MANGO_R, TABLE, type OrchardLayout } from "./orchardLayout";

export interface OrchardHandle extends TalkingPlace {
  /** The child picked a mango: it falls, Koda runs and catches it. `n` is its number, shown on the basket if `numbers`. */
  pick(id: string, n: number, numbers: boolean): void;
  /** Shake a tree: leaves fall and mangoes behind leaves come into view. */
  shake(id: string): void;
  /** Koda goes to a mango the child missed, points up, and it wiggles. */
  showMissed(id: string): void;
  /** Koda sets the basket on the table and covers it. Resolves when it is covered. */
  setDown(): Promise<void>;
  /** The mangoes hop out into a row, numbered in picking order. `each` runs as each one lands. */
  lineUp(order: readonly string[], each?: (n: number) => Promise<void>): Promise<void>;
  cheer(): void;
  /** Everything back on the trees. */
  reset(): void;
}

const KODA_Z = 0.85;
const KODA_SPEED = 4.2;
/** The basket in Koda's paws: this high, this far in front. */
const CARRY = { y: 0.34, out: 0.68 };
/** Where Koda stands when the basket is on the table: beside it, so face and basket both show. */
const BESIDE = { x: 1.2, y: 0, z: 0.7 };
/** Where the basket waits while the mangoes line up, with Koda behind it, clear of the row. */
const BASKET_ASIDE_X = -2.35;
const BADGE_SIZE = 0.5;
const ROW_STAGGER = 0.3;

const MANGO_SWAY: MotionRecipe = { motion: "sway", amount: 0.09, speed: 1.6 };
const CROWN_SWAY: MotionRecipe = { motion: "sway", amount: 0.012, speed: 0.9 };

interface Fruit {
  node: Group;
  home: Vec3;
  tree: number;
  clump?: Object3D;
  picked: boolean;
  badge?: Sprite;
}

/**
 * The orchard at harvest time: mangoes on the trees, Koda with a basket, a
 * market table in front. A picked mango leaves its tree, so what still hangs
 * is what has not been counted.
 */
export function buildOrchard(layout: OrchardLayout): PlaceBuilder<OrchardHandle> {
  return ({ three, scene, camera, motion, avatar, motions, reactions }) => {
    const { BoxGeometry, CylinderGeometry, Group } = three;
    const world = buildOutdoor(three, scene, motions);
    const { root, add } = world;

    /* Trees, each crown alive on its own. */
    const trees = layout.trees.map((spec) => {
      const built = buildFruitTree(three, add, spec);
      root.add(built.root);
      motions.add(built.crown, CROWN_SWAY);
      return { ...built, spec };
    });

    /* Mangoes. */
    const fruits = new Map<string, Fruit>();
    layout.mangoes.forEach((m, i) => {
      const node = buildMango(three, MANGO_R * 0.92);
      node.position.set(m.at.x, m.at.y, m.at.z);
      root.add(node);
      const fruit: Fruit = { node, home: m.at, tree: m.tree, picked: false };
      if (m.hidden) {
        fruit.clump = buildLeafClump(three, add);
        // On the inner side of the mango, so it reads as part of the tree.
        const inward = m.at.x > layout.trees[m.tree].x ? -1 : 1;
        fruit.clump.position.set(m.at.x + inward * 0.18, m.at.y + 0.08, m.at.z + 0.28);
        root.add(fruit.clump);
      }
      fruits.set(`mango-${i}`, fruit);
    });
    const hang = (f: Fruit) => motions.add(f.node, MANGO_SWAY, { phase: f.home.x * 2.1 + f.home.y });
    for (const f of fruits.values()) hang(f);

    /* The market table. */
    add(root, new BoxGeometry(TABLE.width, 0.1, TABLE.depth), "#c9925e", TABLE.x, TABLE.y - 0.05, TABLE.z);
    add(root, new BoxGeometry(TABLE.width - 0.2, 0.16, 0.05), "#8b6ad8", TABLE.x, TABLE.y - 0.18, TABLE.z + TABLE.depth / 2 - 0.04);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      add(root, new CylinderGeometry(0.06, 0.06, TABLE.y - 0.1, 6), "#9a6a3c", TABLE.x + x * (TABLE.width / 2 - 0.25), (TABLE.y - 0.1) / 2, TABLE.z + z * (TABLE.depth / 2 - 0.14));
    }

    /* Koda and the basket. */
    root.add(avatar.root);
    const koda = createActor({ x: -0.4, y: 0, z: KODA_Z }, 0);
    koda.restFacing(0);
    const basket = buildBasket(three, add);
    root.add(basket.root);
    const floor = new Group(); // what a falling mango aims at: the basket's inside
    floor.position.y = 0.3;
    basket.root.add(floor);
    let carried = true;
    let basketBadge: Sprite | undefined;
    const dropBadge = (holder: { badge?: Sprite }) => {
      if (!holder.badge) return;
      reactions.finish(holder.badge);
      holder.badge.parent?.remove(holder.badge);
      disposeTree(holder.badge);
      holder.badge = undefined;
    };
    const showOnBasket = (n: number | null) => {
      const old = { badge: basketBadge };
      dropBadge(old);
      basketBadge = undefined;
      if (n === null) return;
      basketBadge = numberBadge(three, n, "#6d4fd8", BADGE_SIZE);
      basketBadge.position.set(0, 0.2, 0.55);
      basket.root.add(basketBadge);
      void reactions.react(basketBadge, { move: "pop", from: 0.4 });
    };

    camera.position.set(0, 3.2, 8.6);
    camera.lookAt(0, 2.05, 0);
    camera.fov = 48;
    camera.updateProjectionMatrix();

    const dust = createDust(three, root);
    const leaves = createLeaves(three, root, motion);
    const script = createScriptPlayer({ names: new Map(), actors: new Map([["koda", koda]]), space: root, motions, reactions, motion });

    let clock = 0;
    let inBasket = 0;
    let round = 0; // goes up on reset, so late landings of the old try are dropped
    let catches: Promise<void>[] = [];
    const under = (x: number): Vec3 => ({ x: Math.min(3.6, Math.max(-3.6, x)), y: 0, z: KODA_Z });

    const reveal = (f: Fruit) => {
      const clump = f.clump;
      if (!clump?.visible) return;
      void reactions.react(clump, { move: "sink", depth: 0.5 }).then(() => (clump.visible = false));
      leaves.fall(clump.position, 0.3, 5);
    };

    const pack = (f: Fruit) => {
      const slot = basket.slots[inBasket % basket.slots.length];
      inBasket += 1;
      basket.root.add(f.node);
      f.node.position.set(slot.x, slot.y, slot.z);
      f.node.rotation.set(0.5, inBasket * 2.1, 0.6);
      f.node.scale.setScalar(basket.packed);
    };

    const handle: OrchardHandle = {
      pickables() {
        const map = new Map<string, Object3D>();
        for (const [id, f] of fruits) if (!f.picked) map.set(id, f.node);
        trees.forEach((t, i) => map.set(`tree-${i}`, t.root));
        return map;
      },
      backdrops: () => new Set(trees.map((_, i) => `tree-${i}`)),
      orbit: { target: { x: 0, y: 2.05, z: 0 }, yawLimit: 0.35, minPitch: 0.04, maxPitch: 0.5 },
      pick(id, n, numbers) {
        const f = fruits.get(id);
        if (!f || f.picked) return;
        f.picked = true;
        reveal(f);
        reactions.finish(f.node);
        motions.remove(f.node, true);
        const spot = under(f.home.x);
        const far = Math.abs(koda.pose().x - spot.x);
        script.cancel();
        koda.point(false);
        void script.play([{ act: "walkTo", to: spot, speed: KODA_SPEED }, { act: "jump", height: 0.05 }]);
        leaves.fall(f.home, 0.25, 3);
        const mine = round;
        catches.push(
          reactions.react(f.node, { move: "dropInto", seconds: 0.6 + far * 0.13 }, { into: floor }).then(() => {
            if (mine !== round) return;
            pack(f);
            void reactions.react(basket.root, { move: "squash" });
            if (numbers) showOnBasket(n);
          }),
        );
      },
      shake(id) {
        const index = Number(id.replace("tree-", ""));
        const t = trees[index];
        if (!t || reactions.busy(t.crown)) return;
        void reactions.react(t.crown, { move: "wiggle" });
        leaves.fall({ x: t.spec.x, y: t.spec.crownY - 0.4, z: t.spec.z + t.spec.radius * 0.7 }, t.spec.radius * 0.8, 12);
        for (const f of fruits.values()) {
          if (f.tree !== index || f.picked) continue;
          reveal(f);
          if (!reactions.busy(f.node)) void reactions.react(f.node, { move: "wiggle" });
        }
      },
      showMissed(id) {
        const f = fruits.get(id);
        if (!f || f.picked) return;
        reveal(f);
        const side = f.home.x > 0 ? -0.9 : 0.9; // beside it, so Koda's bubble leaves it in view
        koda.think(1);
        script.cancel();
        void script.play([{ act: "walkTo", to: under(f.home.x + side), speed: KODA_SPEED }, { act: "point", on: true }, { wait: 1.6 }, { act: "point", on: false }]);
        void reactions.react(f.node, { move: "wiggle" }).then(() => (f.picked ? undefined : reactions.react(f.node, { move: "wiggle" })));
      },
      async setDown() {
        const mine = round;
        await Promise.all(catches);
        if (mine !== round) return;
        script.cancel();
        await script.play([{ act: "walkTo", to: { x: 0, y: 0, z: KODA_Z }, speed: KODA_SPEED }]);
        if (mine !== round) return;
        carried = false;
        showOnBasket(null);
        void script.play([{ act: "walkTo", to: BESIDE, speed: 2.4 }]);
        await reactions.react(basket.root, { move: "hopTo", to: { x: 0, y: TABLE.y, z: TABLE.z }, height: 0.4 });
        if (mine !== round) return;
        basket.cover.visible = true;
        await reactions.react(basket.cover, { move: "pop" });
      },
      async lineUp(order, each) {
        const mine = round;
        basket.cover.visible = false;
        void script.play([{ act: "walkTo", to: { x: BASKET_ASIDE_X, y: 0, z: KODA_Z }, speed: 3.4 }]);
        await reactions.react(basket.root, { move: "hopTo", to: { x: BASKET_ASIDE_X, y: TABLE.y, z: TABLE.z }, height: 0.35 });
        const out = async (id: string, i: number) => {
          const f = fruits.get(id);
          const spot = layout.row[i];
          if (!f || !spot || mine !== round) return;
          const from = root.worldToLocal(f.node.getWorldPosition(f.node.position.clone()));
          root.add(f.node);
          f.node.position.copy(from);
          f.node.rotation.set(0, 0, 0);
          f.node.scale.setScalar(1);
          await reactions.react(f.node, { move: "hopTo", to: spot, height: 0.55 });
          if (mine !== round) return;
          f.badge = numberBadge(three, i + 1, "#6d4fd8", BADGE_SIZE);
          f.badge.position.set(0, 0.62, 0);
          f.node.add(f.badge);
          void reactions.react(f.badge, { move: "pop" });
          await each?.(i + 1);
        };
        if (each) for (let i = 0; i < order.length; i++) await out(order[i], i);
        else {
          const wait = (s: number) => script.play([{ wait: s }]);
          await Promise.all(order.map((id, i) => wait(i * ROW_STAGGER).then(() => out(id, i))));
        }
      },
      cheer() {
        script.cancel();
        void script.play([{ act: "face", yaw: 0 }, { act: "cheer", seconds: 1.6 }]);
      },
      reset() {
        round += 1;
        script.cancel();
        catches = [];
        inBasket = 0;
        carried = true;
        showOnBasket(null);
        reactions.finish(basket.root);
        basket.cover.visible = false;
        koda.point(false);
        for (const f of fruits.values()) {
          reactions.finish(f.node);
          dropBadge(f);
          motions.remove(f.node);
          root.add(f.node);
          f.node.position.set(f.home.x, f.home.y, f.home.z);
          f.node.rotation.set(0, 0, 0);
          f.node.scale.setScalar(1);
          f.picked = false;
          hang(f);
        }
      },
      talk(on) {
        koda.talk(on);
      },
      focus() {
        const p = koda.pose();
        return { x: p.x, y: p.y, z: p.z };
      },
      // The mangoes hang overhead: Koda's words go below, over the empty table.
      speakBelow() {
        const p = koda.pose();
        return { x: p.x, y: 0.3, z: KODA_Z + CARRY.out };
      },
      keepClear: () => layout.row.flatMap((p) => [{ x: p.x, y: p.y - 0.3, z: p.z + 0.2 }, { x: p.x, y: p.y + 0.9, z: p.z }]),
      update(dt) {
        clock += dt;
        world.update(dt, clock);
        dust.update(dt);
        leaves.update(dt);
        script.update(dt);
        const pose = koda.step(dt);
        if (pose.footfall) dust.puff(pose.x, 0.02, pose.z, 0.25);
        driveAvatar(avatar, pose);
        if (carried) {
          basket.root.position.set(pose.x + Math.sin(pose.yaw) * CARRY.out, pose.y + pose.bob + CARRY.y, pose.z + Math.cos(pose.yaw) * CARRY.out);
          basket.root.rotation.y = pose.yaw;
        }
      },
      dispose() {
        round += 1;
        script.cancel();
        dust.dispose();
        leaves.dispose();
        root.remove(avatar.root);
        scene.remove(root);
        scene.fog = null;
        disposeTree(root);
      },
    };
    return handle;
  };
}
