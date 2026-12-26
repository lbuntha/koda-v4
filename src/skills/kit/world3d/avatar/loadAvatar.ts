import type { Outfit } from "../../../../lib/wardrobe";
import type { Group, Material, Mesh, Object3D } from "three";
import { KODA_MODEL_URLS } from "../../../../assets/models/kodaModelUrls";
import { usesPikoRig, type KodaAvatarId } from "../../../../lib/kodaAvatarIds";
import { squash as squashAt } from "../physics";
import { AVATAR_CLOTHES } from "./clothes";
import type { Kick } from "./body";
import type { AvatarPose } from "./rig";

export interface AvatarPoseInput extends Partial<AvatarPose> {
  /** Height above the ground, in scene units. */
  jump?: number;
  /** Signed foot lift for a planted walking cycle, from -1 to 1. */
  swing?: number;
  /** Landing squash progress 0..1 (1 = round again); undefined = no squash. */
  squash?: number;
  /** Head tilt in radians: the "thinking" pose. */
  tilt?: number;
  headTurn?: number;
  /** Body height scale with volume kept (>1 stretched, <1 squashed). Wins over `squash`. */
  stretch?: number;
  /** Body pitch at the feet in radians, positive = leaning forward. */
  lean?: number;
  /** Body sideways weight shift in radians. */
  roll?: number;
  /** Body twist about the vertical axis in radians. */
  twist?: number;
  /** One foot pushes a scooter along. */
  kick?: Kick;
  /** 0 standing … 1 sitting: legs swing out in front at the hips. */
  sit?: number;
  /** 0 standing … 1 lying on its back: the body tips back about the feet (the place turns it). */
  lie?: number;
}

export interface KodaAvatarHandle {
  root: Object3D;
  standIn?: boolean;
  followPet?(dt: number): void;
  setPose(pose: AvatarPoseInput): void;
  dispose(): void;
}

/**
 * The child's own Koda: legs and a stand-in at once, the real GLB swapped in
 * when it loads (the stand-in stays if it cannot load, e.g. offline with no cache).
 */
export async function loadKodaAvatar(
  three: typeof import("three"),
  avatar: KodaAvatarId,
  signal: AbortSignal,
  outfit?: Outfit,
): Promise<KodaAvatarHandle> {
  const { Group: GroupCtor, Mesh: MeshCtor, MeshStandardMaterial, SphereGeometry } = three;
  const clothes = { ...AVATAR_CLOTHES[avatar], ...outfit };
  const shape = (parent: Object3D, geometry: import("three").BufferGeometry, color: string, x = 0, y = 0, z = 0) => {
    const mesh = new MeshCtor(geometry, new MeshStandardMaterial({ color, roughness: 0.74 }));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const root = new GroupCtor();
  const body = new GroupCtor();
  root.add(body);
  const { buildLowerBody, fitUpperBody } = await import("./body");
  const walk = buildLowerBody(body, clothes, usesPikoRig(avatar));
  const plush = outfit?.pet ? await import("./plush") : null;
  const pet = plush && outfit?.pet ? plush.petModel(outfit.pet, outfit.petStyle) : null;
  if (pet) root.add(pet);
  const standIn = new GroupCtor();
  shape(standIn, new SphereGeometry(0.37, 18, 12), clothes.suit, 0, 1.28);
  shape(standIn, new SphereGeometry(0.34, 18, 12), clothes.suit, 0, 0.72);
  shape(standIn, new SphereGeometry(0.23, 18, 12), "#f4d7b0", 0, 1.22, 0.24).scale.set(1.1, 0.81, 0.68);
  body.add(standIn);

  let rig: ((pose: AvatarPose) => void) | undefined;
  let head: Object3D | undefined;
  try {
    const [{ GLTFLoader }, { bindAvatarRig }, { dressModel }] = await Promise.all([
      import("three/addons/loaders/GLTFLoader.js"),
      import("./rig"),
      import("./accessories"),
    ]);
    const { scene: model } = await new GLTFLoader().loadAsync(KODA_MODEL_URLS[avatar]);
    if (signal.aborted) disposeTree(model);
    else {
      fitUpperBody(model, outfit ?? {});
      body.remove(standIn);
      disposeTree(standIn);
      dressModel(model, outfit ?? {});
      body.add(model as Group);
      rig = bindAvatarRig(model as Group, clothes.suit, clothes.sole);
      head = model.getObjectByName("Head") ?? undefined;
    }
  } catch {
    // Keep the stand-in: a lesson never waits on a model.
  }

  return {
    root,
    standIn: !rig,
    followPet: pet && plush ? plush.petFollower(pet) : undefined,
    setPose(pose) {
      const stride = pose.stride ?? 0;
      rig?.({ stride, blink: pose.blink ?? 0, delight: pose.delight ?? 0, wave: pose.wave ?? 0, landing: pose.landing ?? 0, talk: pose.talk ?? 0, yawn: pose.yawn ?? 0, point: pose.point ?? 0, hold: pose.hold ?? 0, arms: pose.arms, armsBy: pose.armsBy });
      root.position.y = (pose.jump ?? 0) + walk(stride, pose.swing, pose.sit ?? 0, pose.kick);
      if (pet) {
        pet.visible = !pose.lie;
        const bounce = Math.abs(pose.swing ?? 0);
        pet.position.y = 0.31 + bounce * 0.093;
        pet.rotation.z = (pose.swing ?? 0) * 0.09;
      }
      /* Tip back about the feet; YXZ so a place's own turn (yaw) on this root still comes first. */
      root.rotation.order = "YXZ";
      root.rotation.x = -(pose.lie ?? 0) * Math.PI * 0.5;
      const s = pose.stretch !== undefined ? { xz: 1 / Math.sqrt(pose.stretch), y: pose.stretch } : pose.squash === undefined ? { xz: 1, y: 1 } : squashAt(pose.squash);
      body.scale.set(s.xz, s.y, s.xz);
      body.rotation.set(pose.lean ?? 0, pose.twist ?? 0, pose.roll ?? 0);
      if (head) {
        head.rotation.y = pose.headTurn ?? 0;
        head.rotation.z = pose.tilt ?? 0;
      }
    },
    dispose() {
      disposeTree(root);
    },
  };
}

export function disposeTree(node: Object3D): void {
  node.traverse((child) => {
    const mesh = child as Mesh;
    mesh.geometry?.dispose();
    const material = mesh.material as Material | Material[] | undefined;
    if (Array.isArray(material)) material.forEach((m) => m.dispose());
    else material?.dispose();
  });
}
