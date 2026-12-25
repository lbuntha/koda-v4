import type { Mesh, MeshStandardMaterial, Object3D } from "three";
import { CAP } from "../activities/wearables";
import { bake } from "../bake";

export interface Helmet {
  /** Put it on Koda's head (`by` 0..1: it pops on and off). Koda's own hat waits meanwhile. */
  wear(avatar: Object3D, by: number): void;
  /** Hung over a handlebar while nobody wears it. */
  hang(on: Object3D, at: { y: number; z: number }, by: number): void;
}

/** A riding helmet that fits every character. In the head's own units, like the hats (accessories.ts). */
export function createHelmet(three: typeof import("three"), tone: string): Helmet {
  const { Color, Group, MeshStandardMaterial: Material, Mesh: MeshOf, SphereGeometry, TorusGeometry } = three;
  const dark = `#${new Color(tone).multiplyScalar(0.6).getHexString()}`;
  const form = new Group();
  const add = (geometry: import("three").BufferGeometry, color: string, x: number, y: number, z: number, w = 1, h = 1, d = 1) => {
    const mesh = new MeshOf(geometry, new Material({ color }));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    form.add(mesh);
    return mesh;
  };
  add(new SphereGeometry(1, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), tone, 0, 0.42, 0.06, 0.92, 0.74, 0.86);
  /* The padded edge, and a short peak over the eyes. */
  add(new TorusGeometry(1, 0.065, 10, 40), dark, 0, 0.42, 0.06, 0.9, 0.84, 1).rotation.x = Math.PI / 2;
  add(new SphereGeometry(1, 24, 10), dark, 0, 0.45, 0.82, 0.5, 0.05, 0.2).rotation.x = 0.14;
  /* Air holes along the top, and a stripe. */
  for (const x of [-0.36, 0.36]) {
    for (const turn of [0.35, -0.35]) {
      add(new SphereGeometry(1, 14, 8), "#2f3040", x, 0.42 + 0.66 * Math.cos(turn) * 0.99, 0.06 + 0.84 * Math.sin(turn), 0.055, 0.05, 0.19).rotation.x = turn;
    }
  }
  const stripe = add(new TorusGeometry(1, 0.05, 6, 28, Math.PI), "#f8fafc", 0, 0.42, 0.06, 0.865, 0.745, 2.2);
  stripe.rotation.y = Math.PI / 2;
  const shell: Mesh = bake(form);
  (shell.material as MeshStandardMaterial).roughness = 0.38;
  shell.name = "helmet";
  /* Open underneath, so its shadow would be a loose ring; Koda's own shadow is enough. */
  shell.castShadow = false;

  /** The same helmet off the head; as big as it was worn. */
  const spare = new MeshOf(shell.geometry, shell.material);
  spare.name = "helmet-off";
  let worn = 0.36;
  const size = new three.Vector3();

  let head: Object3D | undefined;
  let cap: Object3D | undefined;
  const on = (node: Object3D | null | undefined, avatar: Object3D): boolean => Boolean(node && (node === avatar || on(node.parent, avatar)));
  return {
    wear(avatar, by) {
      if (by <= 0.02) {
        if (!shell.parent) return;
        shell.removeFromParent();
        if (cap) cap.visible = true;
        head = cap = undefined;
        return;
      }
      /* The child may change character on the way: find the new head then. */
      if (!head || !on(head, avatar)) {
        head = avatar.getObjectByName("Head");
        cap = head?.getObjectByName(CAP);
        head?.add(shell);
        if (head) worn = head.getWorldScale(size).x || worn;
      }
      if (cap) cap.visible = false;
      shell.scale.setScalar(Math.max(0.001, by));
      shell.position.y = (1 - by) * 0.5;
    },
    hang(on, at, by) {
      if (spare.parent !== on) on.add(spare);
      spare.visible = by > 0.02;
      spare.scale.setScalar(Math.max(0.001, by * worn * 0.8));
      spare.position.set(0, at.y - worn * 0.2 + (1 - by) * 0.25, at.z);
      spare.rotation.x = 0.12;
    },
  };
}
