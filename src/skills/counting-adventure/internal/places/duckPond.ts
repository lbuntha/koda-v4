import type { Object3D, Sprite } from "three";
import type { PlaceBuilder, PlaceHandle } from "../../../kit/world3d/World3D";
import type { Vec3 } from "../../../kit/world3d/physics";
import { createActor } from "../../../kit/world3d/avatar/actor";
import { driveAvatar } from "../../../kit/world3d/avatar/drive";
import { disposeTree } from "../../../kit/world3d/avatar/loadAvatar";
import { numberBadge } from "../../../kit/world3d/effects/badge";
import { createDust } from "../../../kit/world3d/effects/dust";
import { createWater } from "../../../kit/world3d/effects/water";
import type { MotionRecipe } from "../../../kit/world3d/motion/recipes";
import { createScriptPlayer, type Step } from "../../../kit/world3d/sequence/script";
import { buildOutdoor } from "../../../kit/world3d/scenery";
import { POND } from "./duckPondLayout";

export interface DuckPondHandle extends PlaceHandle {
  /** Show the child's number on a duck they tapped. `badges: false` hides it. */
  markCounted(id: string, n: number, badges: boolean): void;
  clearCounts(): void;
  /** Counted ducks hop to the bank in tap order. Resolves when they stand in the row. */
  lineUp(order: readonly string[]): Promise<void>;
  cheer(): void;
  think(): void;
  /** Koda talks (mouth and head move) while a voice line plays. */
  talk(on: boolean): void;
}

const KODA_Z = -2.95;
const KODA_SPEED = 2.4;
const KODA_MIN_X = -3.8;
const KODA_MAX_X = 3.8;
const WATER_Y = 0.07;
/** Ducks hop onto the bank one after another, this far apart (seconds). */
const ROW_STAGGER = 0.32;
const BADGE_SIZE = 0.62;

/* What the scene's things do, as kit data. Ducks' beaks point along +x, hence the turn. */
const PADDLE: MotionRecipe = { motion: "paddle", radius: [0.12, 0.05], speed: 0.55, yawOffset: -Math.PI / 2 };
const BOB: MotionRecipe = { motion: "bob", amount: 0.025, speed: 2.4 };
const REED: MotionRecipe = { motion: "sway", amount: 0.06, speed: 1.4 };
const WADDLE: MotionRecipe = { motion: "sway", amount: 0.06, speed: 6 };

interface Duck {
  node: Object3D;
  body: Object3D;
  home: Vec3;
  badge?: Sprite;
  onBank: boolean;
}

/**
 * Duck Pond: ducklings paddling on a pond, Koda on the bank. Low-poly, built
 * from primitives so it loads with no network.
 *
 * Alive but fair to count: ducks paddle in small circles around their own spot
 * (never past each other), and the camera never moves while the child counts.
 * Every tap answers back: the duck jumps with a splash, its number pops up, and
 * Koda walks over, points and hops. Counted ducks then hop to the bank as a row.
 *
 * Everything that moves comes from the kit: Koda's standard moves, motions for
 * paddling, bobbing and swaying, reactions for hops, water and dust effects, and
 * scene scripts for the moments.
 */
export function buildDuckPond(layout: { swim: Vec3[]; bank: Vec3[] }): PlaceBuilder<DuckPondHandle> {
  return ({ three, scene, camera, motion, avatar, motions, reactions }) => {
    const { Mesh: MeshCtor, SphereGeometry, ConeGeometry, CylinderGeometry, BoxGeometry, Group, TorusGeometry, DodecahedronGeometry } = three;
    const world = buildOutdoor(three, scene, motions);
    const root = world.root;
    const add = world.add;

    /* The pond: sunk water inside a raised, stony rim, so it reads as a real pond. */
    const pondW = (POND.maxX - POND.minX) / 2 + 0.8;
    const pondD = (POND.maxZ - POND.minZ) / 2 + 0.6;
    const pondZ = (POND.maxZ + POND.minZ) / 2;
    const rim = add(root, new TorusGeometry(1, 0.09, 8, 48), "#a7b59a", 0, 0.03, pondZ);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(pondW + 0.05, pondD + 0.05, 1.4);
    const bed = add(root, new CylinderGeometry(1, 1, 0.05, 48), "#3c86a8", 0, -0.04, pondZ);
    bed.scale.set(pondW, 1, pondD);
    const water = new MeshCtor(
      new CylinderGeometry(1, 1, 0.04, 48),
      new three.MeshStandardMaterial({ color: "#58b9e4", roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88 }),
    );
    water.position.set(0, 0.03, pondZ);
    water.scale.set(pondW, 1, pondD);
    water.receiveShadow = true;
    root.add(water);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + (i % 3) * 0.05;
      const r = 0.12 + ((i * 37) % 10) / 100;
      const stone = add(root, new DodecahedronGeometry(r, 0), i % 3 ? "#b9bcae" : "#9ea493", Math.cos(a) * (pondW + 0.12), r * 0.45, pondZ + Math.sin(a) * (pondD + 0.12));
      stone.rotation.set(i, i * 2, 0);
      if (Math.sin(a) < -0.55 && Math.abs(Math.cos(a)) < 0.75) stone.visible = false; // gap for the bank
    }
    /* The sandy bank where the counted ducks line up. */
    add(root, new BoxGeometry(7.6, 0.14, 1.05), "#e4c792", 0, 0.07, -2.12);

    /* Lily pads and reeds on the water's edge. */
    for (const [x, z, r] of [[-3.3, 1.25, 0.32], [2.9, -0.85, 0.28], [3.45, 1.3, 0.22], [-2.7, -0.9, 0.24]] as const) {
      const pad = add(root, new CylinderGeometry(r, r, 0.02, 20), "#5d9b4a", x, 0.06, z);
      pad.rotation.y = x;
      pad.castShadow = false;
    }
    const reeds: Object3D[] = [];
    for (const [x, z] of [[-4.0, 0.3], [-3.85, 0.95], [4.05, 0.1], [3.95, -0.45], [4.1, 0.65]] as const) {
      for (let k = 0; k < 3; k++) {
        const reed = new Group();
        reed.position.set(x + k * 0.12, 0, z + (k % 2) * 0.1);
        add(reed, new CylinderGeometry(0.025, 0.035, 0.9 + k * 0.15, 6), "#5f8f3a", 0, 0.45 + k * 0.07);
        add(reed, new CylinderGeometry(0.06, 0.06, 0.22, 8), "#8a5a35", 0, 0.95 + k * 0.15);
        root.add(reed);
        reeds.push(reed);
      }
    }

    /* Ducks: body, tail, head, beak, eyes, a little wing. */
    const ducks = new Map<string, Duck>();
    layout.swim.forEach((p, i) => {
      const duck = new Group();
      const body = new Group();
      duck.add(body);
      add(body, new SphereGeometry(0.3, 18, 12), "#fffdf2", 0, 0.22).scale.set(1.2, 0.78, 0.92);
      add(body, new ConeGeometry(0.12, 0.22, 10), "#fffdf2", -0.36, 0.34).rotation.z = Math.PI / 2.6;
      add(body, new SphereGeometry(0.15, 12, 8), "#f4eedb", 0, 0.3, 0.2).scale.set(1.3, 0.6, 0.5);
      add(body, new SphereGeometry(0.15, 12, 8), "#f4eedb", 0, 0.3, -0.2).scale.set(1.3, 0.6, 0.5);
      add(body, new SphereGeometry(0.19, 16, 12), "#fffdf2", 0.26, 0.55);
      const beak = add(body, new ConeGeometry(0.075, 0.2, 10), "#f28b30", 0.49, 0.52);
      beak.rotation.z = -Math.PI / 2;
      for (const z of [-0.1, 0.1]) add(body, new SphereGeometry(0.032, 8, 6), "#24203a", 0.38, 0.6, z);
      duck.position.set(p.x, p.y, p.z);
      duck.rotation.y = i % 2 ? 0.6 : -0.5;
      root.add(duck);
      ducks.set(`duck-${i}`, { node: duck, body, home: p, onBank: false });
    });


    /* Koda walks the grass path behind the bank, so the row of ducks stays in front. */
    root.add(avatar.root);
    avatar.root.position.y = 0.02;
    const koda = createActor({ x: -3.6, y: 0, z: KODA_Z }, 0.6);
    koda.restFacing(0); // between moves Koda turns back to the child

    /* Low enough to feel like standing at the pond, high enough that no duck hides another. */
    camera.position.set(0, 3.9, 7.4);
    camera.lookAt(0, 0.2, -0.4);
    camera.fov = 44;
    camera.updateProjectionMatrix();

    /* Life: reeds sway, ducks paddle and bob, the water ripples now and then. */
    for (const reed of reeds) motions.add(reed, REED);
    const swim = (duck: Duck) => {
      motions.add(duck.node, PADDLE, { phase: duck.home.x * 1.9 });
      motions.add(duck.node, BOB, { phase: duck.home.z * 2.3 });
    };
    for (const duck of ducks.values()) swim(duck);
    const ripples = createWater(three, root, WATER_Y, motion);
    ripples.idle(POND, 1.8);
    const dust = createDust(three, root);

    /* Names for scene scripts: the ducks, and the spots on the bank where the row stands. */
    const names = new Map<string, Object3D>([...ducks].map(([id, d]) => [id, d.node]));
    layout.bank.forEach((p, i) => {
      const spot = new Group();
      spot.position.set(p.x, p.y, p.z);
      root.add(spot);
      names.set(`bank-${i}`, spot);
    });
    const env = {
      names,
      actors: new Map([["koda", koda]]),
      space: root,
      motions,
      reactions,
      motion,
      effects: {
        splash: (at: Vec3, strength?: number) => ripples.splash(at.x, at.z, strength),
        dust: (at: Vec3, strength?: number) => dust.puff(at.x, at.y, at.z, strength ?? 0.5),
      },
    };
    /* Two players: Koda's (a new tap replaces the last walk) and the ducks' row. */
    const kodaScript = createScriptPlayer(env);
    const rowScript = createScriptPlayer(env);

    let clock = 0;
    const pathX = (x: number) => Math.min(KODA_MAX_X, Math.max(KODA_MIN_X, x));

    const handle: DuckPondHandle = {
      pickables: () => new Map([...ducks].map(([id, d]) => [id, d.node])),
      orbit: { target: { x: 0, y: 0.2, z: -0.5 }, yawLimit: 0.85, minPitch: 0.22, maxPitch: 1.0 },
      markCounted(id, n, badges) {
        const duck = ducks.get(id);
        if (!duck || duck.badge) return;
        void reactions.react(duck.node, { move: "hop", height: 0.23 });
        ripples.splash(duck.node.position.x, duck.node.position.z, 0.55);
        // Koda walks over along the path, looks at the duck, points, and gives a little hop.
        kodaScript.cancel();
        void kodaScript.play([
          { act: "walkTo", to: { x: pathX(duck.node.position.x - 0.6), y: 0, z: KODA_Z }, speed: KODA_SPEED },
          { act: "lookAt", to: id },
          { together: [{ act: "point", on: true }, { act: "jump", height: 0.07 }] },
          { wait: 0.9 },
          { act: "point", on: false },
        ]);
        if (!badges) return;
        duck.badge = numberBadge(three, n, "#6d4fd8", BADGE_SIZE);
        duck.badge.position.set(0.1, 1.1, 0);
        duck.node.add(duck.badge);
        void reactions.react(duck.badge, { move: "pop" });
      },
      clearCounts() {
        rowScript.cancel();
        kodaScript.cancel();
        for (const duck of ducks.values()) {
          reactions.finish(duck.node);
          if (duck.badge) {
            reactions.finish(duck.badge);
            duck.node.remove(duck.badge);
            disposeTree(duck.badge);
            duck.badge = undefined;
          }
          motions.remove(duck.body);
          motions.remove(duck.node, true);
          duck.onBank = false;
          duck.node.position.set(duck.home.x, duck.home.y, duck.home.z);
          swim(duck);
        }
      },
      async lineUp(order) {
        const last = layout.bank[order.length - 1];
        kodaScript.cancel();
        void kodaScript.play([{ act: "walkTo", to: { x: pathX((last?.x ?? 0) + 1.1), y: 0, z: KODA_Z }, speed: KODA_SPEED }]);
        // Each duck in tap order: wait its turn, hop onto its spot, land with a puff of sand.
        const row: Step[] = [];
        const landed: string[] = [];
        order.forEach((id, i) => {
          const duck = ducks.get(id);
          if (!duck || !names.has(`bank-${i}`)) return;
          // Out of the water: stop paddling where it is, turn to face along the row.
          duck.onBank = true;
          reactions.finish(duck.node);
          motions.remove(duck.node, true);
          duck.node.rotation.y = -Math.PI / 2 + 0.0001;
          landed.push(id);
          row.push({
            sequence: [
              { wait: i * ROW_STAGGER },
              { react: id, do: { move: "hopTo", to: `bank-${i}`, height: 0.6 } },
              { effect: "dust", at: `bank-${i}`, strength: 0.4 },
            ],
          });
        });
        const steps: Step[] = [{ together: row }];
        const result = await rowScript.play(steps);
        // On the bank they waddle on the spot (a cancelled row is being cleared: leave it).
        if (result === "done") for (const id of landed) motions.add(ducks.get(id)!.body, WADDLE);
      },
      cheer() {
        kodaScript.cancel();
        void kodaScript.play([{ act: "face", yaw: 0 }, { act: "cheer", seconds: 1.6 }]);
      },
      think() {
        koda.think(1.2);
        void koda.oops();
      },
      talk(on) {
        koda.talk(on);
      },
      keepClear() {
        // The row on the bank, from its feet to the numbers over it: the child's proof.
        return layout.bank.flatMap((p) => [
          { x: p.x, y: p.y - 0.1, z: p.z + 0.4 },
          { x: p.x, y: p.y + 1.4, z: p.z },
        ]);
      },
      focus() {
        const p = koda.pose();
        return { x: p.x, y: p.y + 0.02, z: p.z };
      },
      update(dt) {
        clock += dt;
        world.update(dt, clock);
        ripples.update(dt);
        dust.update(dt);
        kodaScript.update(dt);
        rowScript.update(dt);
        const pose = koda.step(dt);
        if (pose.footfall) dust.puff(pose.x, 0.02, pose.z, 0.25);
        if (pose.landed) dust.puff(pose.x, 0.02, pose.z, 0.6);
        driveAvatar(avatar, pose);
      },
      dispose() {
        kodaScript.cancel();
        rowScript.cancel();
        ripples.dispose();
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
