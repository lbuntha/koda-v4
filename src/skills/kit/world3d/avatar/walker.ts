import type { BufferGeometry, Group, Material, Mesh, Object3D } from "three";
import type { KodaAvatarId } from "../../../../lib/kodaAvatarIds";
import type { Outfit } from "../../../../lib/wardrobe";
import { bake, coarsen } from "../bake";
import type { ActorPose } from "./actor";
import { legAngles, legDrop } from "./body";
import { AVATAR_CLOTHES } from "./clothes";
import { disposeTree, loadKodaAvatar } from "./loadAvatar";

/** One look for people passing by: a real Koda and what it wears. */
export interface WalkerLook {
  avatar: KodaAvatarId;
  outfit?: Outfit;
}

export interface Walker {
  root: Group;
  /** Draw the body of this pose: steps, arms, head. The caller puts `root` where the pose stands. */
  draw(pose: ActorPose): void;
  /** Lighter the farther away: `far` is the camera's distance. Starts lightest. */
  detail(far: number): void;
}

/** The parts that move by themselves; everything else is one still body. */
const LIMBS = ["shoe-left", "shoe-right", "knee-left", "knee-right", "hip-left", "hip-right", "ArmL", "ArmR", "Head"] as const;
type Limb = (typeof LIMBS)[number];

/**
 * Nearer than `within`, corners closer than `cell` are joined (scene units).
 * The whole model has about 45,000 faces; these have about a third, a sixth and
 * a fifteenth. The farthest cast no shadow: it would be a dot.
 */
const LEVELS = [
  { within: 11, cell: 0.025, shadow: true },
  { within: 22, cell: 0.05, shadow: true },
  { within: Infinity, cell: 0.09, shadow: false },
] as const;
/** Step back this much farther before losing detail, so nobody flickers at the edge. */
const LINGER = 2;

/** Let the phone draw a frame between two pieces of work. */
const breath = () => new Promise<void>((next) => setTimeout(next));

export interface WalkerMold {
  /** One more Koda with this look. All of them share the same shapes. */
  make(): Walker;
  dispose(): void;
}

/**
 * A real Koda for a busy street: the model is loaded once per look and joined
 * into ten pieces that everyone with that look shares, so a street full of
 * Kodas costs a phone about as much as plain figures. No face shapes or
 * blinking: for the child's own Koda and real friends use `loadKodaAvatar`.
 * Null when the model could not be loaded.
 */
export async function loadWalkerMold(three: typeof import("three"), { avatar, outfit }: WalkerLook, signal: AbortSignal): Promise<WalkerMold | null> {
  const base = AVATAR_CLOTHES[avatar];
  const model = await loadKodaAvatar(three, avatar, signal, { pants: base.suit, shoes: base.shoe, ...outfit });
  if (signal.aborted || model.standIn || LIMBS.some((name) => !model.root.getObjectByName(name))) {
    model.dispose();
    return null;
  }
  model.setPose({});
  const holder = new three.Group();
  holder.add(model.root);
  holder.updateMatrixWorld(true);
  /* Where each limb turns, before any is taken off the body. */
  const pivots = new Map<Limb, Object3D>();
  for (const name of LIMBS) {
    const pivot = new three.Group();
    model.root.getObjectByName(name)!.matrixWorld.decompose(pivot.position, pivot.quaternion, pivot.scale);
    pivots.set(name, pivot);
  }
  /* Feet, then knees, then hips: each is baked without the part that hangs from it. */
  const shapes = new Map<Limb, Mesh>();
  for (const name of LIMBS) {
    shapes.set(name, bake(model.root.getObjectByName(name)!));
    await breath();
  }
  const trunk = bake(holder);
  const levels = new Map<BufferGeometry, BufferGeometry[]>();
  for (const [name, mesh] of [["", trunk], ...shapes] as [string, Mesh][]) {
    const whole = mesh.geometry;
    /* Shapes are in their own size: the head and arms are drawn at half of it. */
    const size = pivots.get(name as Limb)?.scale.x ?? 1;
    /* Each level is made from the one before, which is already far smaller. */
    const made: BufferGeometry[] = [];
    for (const { cell } of LEVELS) made.push(coarsen(made[made.length - 1] ?? whole, cell / size));
    whole.dispose();
    await breath();
    if (signal.aborted) break;
    mesh.geometry = made[made.length - 1];
    mesh.castShadow = LEVELS[LEVELS.length - 1].shadow;
    levels.set(mesh.geometry, made);
  }
  if (signal.aborted) {
    for (const mesh of [trunk, ...shapes.values()]) disposeTree(mesh);
    for (const made of levels.values()) for (const shape of made) shape.dispose();
    return null;
  }
  const hung = (name: Limb, from: Limb) => pivots.get(name)!.position.clone().sub(pivots.get(from)!.position);

  return {
    make() {
      const root = new three.Group();
      const body = new three.Group();
      root.add(body);
      body.add(trunk.clone());
      const limb = (name: Limb, parent: Object3D = body) => {
        const pivot = pivots.get(name)!.clone();
        pivot.name = name;
        pivot.rotation.order = "XYZ";
        pivot.add(shapes.get(name)!.clone());
        parent.add(pivot);
        return pivot;
      };
      const legs = ([["hip-left", "knee-left", "shoe-left", -1], ["hip-right", "knee-right", "shoe-right", 1]] as const).map(([h, k, f, side]) => {
        const hip = limb(h);
        const knee = limb(k, hip);
        const foot = limb(f, knee);
        knee.position.copy(hung(k, h));
        foot.position.copy(hung(f, k));
        return { hip, knee, foot, side };
      });
      const arms = ([["ArmL", -1], ["ArmR", 1]] as const).map(([name, side]) => ({ arm: limb(name), side }));
      const head = limb("Head");
      let level: number = LEVELS.length - 1;
      const pieces: { mesh: Mesh; made: BufferGeometry[] }[] = [];
      root.traverse((node) => {
        const mesh = node as Mesh;
        if (mesh.isMesh) pieces.push({ mesh, made: levels.get(mesh.geometry)! });
      });
      return {
        root,
        detail(far) {
          const next = LEVELS.findIndex(({ within }, i) => far < within + (i >= level ? LINGER : 0));
          if (next === level) return;
          level = next;
          for (const { mesh, made } of pieces) {
            mesh.geometry = made[level];
            mesh.castShadow = LEVELS[level].shadow;
          }
        },
        draw(pose) {
          const { stride, swing, sit } = pose;
          for (const { hip, knee, foot, side } of legs) {
            const turn = legAngles(stride, swing, sit, side);
            hip.rotation.x = turn.hip;
            knee.rotation.x = turn.knee;
            foot.rotation.x = turn.foot;
          }
          /* The same arm swing as the full rig (rig.ts), without the gestures. */
          for (const { arm, side } of arms) arm.rotation.set(-stride * side * 0.43, 0, side * 0.12);
          head.rotation.set(pose.nod * 0.11, pose.headTurn ?? 0, pose.tilt);
          body.scale.set(1 / Math.sqrt(pose.stretch), pose.stretch, 1 / Math.sqrt(pose.stretch));
          body.rotation.set(pose.lean, pose.twist, pose.roll);
          body.position.y = pose.bob + legDrop(stride, swing, sit);
        },
      };
    },
    dispose() {
      for (const mesh of [trunk, ...shapes.values()]) (mesh.material as Material).dispose();
      for (const made of levels.values()) for (const shape of made) shape.dispose();
    },
  };
}
