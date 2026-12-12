import type { Group, Material, Mesh, Object3D } from "three";
import { KODA_MODEL_URLS } from "../../../../assets/models/kodaModelUrls";
import type { KodaAvatarId } from "../../../../lib/kodaAvatarIds";
import { squash as squashAt } from "../physics";
import { AVATAR_CLOTHES } from "./clothes";
import type { AvatarPose } from "./rig";

export interface AvatarPoseInput extends Partial<AvatarPose> {
  /** Height above the ground, in scene units. */
  jump?: number;
  /** Landing squash progress 0..1 (1 = round again); undefined = no squash. */
  squash?: number;
  /** Head tilt in radians: the "thinking" pose. */
  tilt?: number;
  /** Body height scale with volume kept (>1 stretched, <1 squashed). Wins over `squash`. */
  stretch?: number;
  /** Body pitch at the feet in radians, positive = leaning forward. */
  lean?: number;
  /** Body sideways weight shift in radians. */
  roll?: number;
  /** Body twist about the vertical axis in radians. */
  twist?: number;
}

export interface KodaAvatarHandle {
  root: Object3D;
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
): Promise<KodaAvatarHandle> {
  const { CapsuleGeometry, Group: GroupCtor, Mesh: MeshCtor, MeshStandardMaterial, SphereGeometry, Box3, Vector3 } = three;
  const clothes = AVATAR_CLOTHES[avatar];
  const shape = (parent: Object3D, geometry: import("three").BufferGeometry, color: string, x = 0, y = 0, z = 0) => {
    const mesh = new MeshCtor(geometry, new MeshStandardMaterial({ color, roughness: 0.74 }));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const root = new GroupCtor();
  const body = new GroupCtor();
  root.add(body);
  const legs = [-1, 1].map((side) => {
    const hip = new GroupCtor();
    hip.position.set(side * 0.21, 0.45, 0.02);
    shape(hip, new CapsuleGeometry(0.133, 0.264, 6, 12), clothes.suit, 0, -0.15, 0);
    const foot = new GroupCtor();
    foot.position.set(0, -0.35, 0);
    shape(foot, new SphereGeometry(0.17, 18, 12), clothes.shoe, 0, 0, 0.095).scale.set(1, 0.53, 1.46);
    shape(foot, new SphereGeometry(0.174, 18, 12), clothes.sole, 0, -0.049, 0.095).scale.set(1, 0.24, 1.46);
    hip.add(foot);
    body.add(hip);
    return { hip, side };
  });
  const standIn = new GroupCtor();
  shape(standIn, new SphereGeometry(0.37, 18, 12), clothes.suit, 0, 1.28);
  shape(standIn, new SphereGeometry(0.34, 18, 12), clothes.suit, 0, 0.72);
  shape(standIn, new SphereGeometry(0.23, 18, 12), "#f4d7b0", 0, 1.22, 0.24).scale.set(1.1, 0.81, 0.68);
  body.add(standIn);

  let rig: ((pose: AvatarPose) => void) | undefined;
  let head: Object3D | undefined;
  try {
    const [{ GLTFLoader }, { bindAvatarRig }] = await Promise.all([
      import("three/addons/loaders/GLTFLoader.js"),
      import("./rig"),
    ]);
    const { scene: model } = await new GLTFLoader().loadAsync(KODA_MODEL_URLS[avatar]);
    if (!signal.aborted) {
      const bounds = new Box3().setFromObject(model);
      const center = bounds.getCenter(new Vector3());
      const scale = 1.55 / bounds.getSize(new Vector3()).y;
      model.scale.setScalar(scale);
      model.position.set(-center.x * scale, 0.37 - bounds.min.y * scale, -center.z * scale);
      for (const name of ["FootL", "FootR"]) {
        const foot = model.getObjectByName(name);
        if (foot) foot.visible = false;
      }
      body.remove(standIn);
      disposeTree(standIn);
      body.add(model as Group);
      rig = bindAvatarRig(model as Group, clothes.suit, clothes.sole);
      head = model.getObjectByName("Head") ?? undefined;
    }
  } catch {
    // Keep the stand-in: a lesson never waits on a model.
  }

  return {
    root,
    setPose(pose) {
      const stride = pose.stride ?? 0;
      rig?.({ stride, blink: pose.blink ?? 0, delight: pose.delight ?? 0, wave: pose.wave ?? 0, landing: pose.landing ?? 0, talk: pose.talk ?? 0, point: pose.point ?? 0 });
      for (const { hip, side } of legs) hip.rotation.x = stride * side * 0.81;
      root.position.y = pose.jump ?? 0;
      const s = pose.stretch !== undefined ? { xz: 1 / Math.sqrt(pose.stretch), y: pose.stretch } : pose.squash === undefined ? { xz: 1, y: 1 } : squashAt(pose.squash);
      body.scale.set(s.xz, s.y, s.xz);
      body.rotation.set(pose.lean ?? 0, pose.twist ?? 0, pose.roll ?? 0);
      if (head) head.rotation.z = pose.tilt ?? 0;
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
