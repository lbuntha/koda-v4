import { CapsuleGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3, type Object3D } from "three";
import type { Outfit } from "../../../../lib/wardrobe";
import { CAP, GLASSES } from "../activities/wearables";

/** Work in the original GLB's local coordinates, before any scene-specific scaling. */
export function dressModel(model: Object3D, outfit: Outfit) {
  const head = model.getObjectByName("Head");
  const torso = model.getObjectByName("Torso");
  if (!head || !torso) return;

  const oval = (parent: Object3D, color: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const mesh = new Mesh(new SphereGeometry(1, 32, 18), new MeshStandardMaterial({ color }));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  };

  if (outfit.hat) {
    /* One group, its middle inside the crown, named so a place can take the cap off (see activities/wearables). */
    const cap = new Group();
    cap.name = CAP;
    const mid = new Vector3(0, 0.6, 0.3);
    cap.position.copy(mid);
    head.add(cap);
    const part = (color: string, x: number, y: number, z: number, w: number, h: number, d: number) => oval(cap, color, x - mid.x, y - mid.y, z - mid.z, w, h, d);
    if (outfit.hatStyle === "beanie") {
      part(outfit.hat, 0, 0.63, 0.08, 0.77, 0.47, 0.69);
      part(outfit.hat, 0, 0.58, 0.08, 0.835, 0.16, 0.75);
      part("#fff2cd", 0, 1.13, 0.08, 0.16, 0.16, 0.16);
      for (let i = 0; i < 24; i++) {
        const angle = i * Math.PI / 12;
        part(outfit.hat, 0.824 * Math.sin(angle), 0.58, 0.08 + 0.743 * Math.cos(angle), 0.024, 0.089, 0.024);
      }
    } else if (outfit.hatStyle === "sunhat") {
      part(outfit.hat, 0, 0.67, 0.08, 0.72, 0.38, 0.66);
      part(outfit.hat, 0, 0.53, 0.08, 1.073, 0.067, 0.996);
      part("#fff2cd", 0, 0.65, 0.08, 0.744, 0.10, 0.68);
    } else {
      // A short crown leaves the ear tips visible on the long-eared models.
      part(outfit.hat, 0, 0.61, 0.11, 0.79, 0.41, 0.66);
      part(outfit.hat, 0, 0.55, 0.55, 0.76, 0.055, 0.48).rotation.x = 0.08;
      part("#f9a8c9", 0, 1.02, 0.11, 0.082, 0.046, 0.082);
      part("#ffffff", 0, 0.78, 0.725, 0.103, 0.103, 0.03).rotation.x = -0.33;
      part("#8b5cf6", 0, 0.78, 0.753, 0.061, 0.061, 0.02).rotation.x = -0.33;
    }
  }
  if (outfit.glasses) {
    /*
     * One group, its middle between the lenses, named so a place can take
     * the glasses off and put them down (see activities/wearables).
     */
    const glasses = new Group();
    glasses.name = GLASSES;
    const mid = new Vector3(0, 0.05, 0.6);
    glasses.position.copy(mid);
    head.add(glasses);
    const frame = new MeshStandardMaterial({ color: outfit.glasses, roughness: 0.34 });
    const bar = (a: Vector3, b: Vector3) => {
      const arm = new Mesh(new CapsuleGeometry(0.025, a.distanceTo(b), 4, 10), frame);
      arm.position.lerpVectors(a, b, 0.5).sub(mid);
      arm.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize());
      glasses.add(arm);
    };
    for (const side of [-1, 1]) {
      const eye = head.getObjectByName(side < 0 ? "EyeL" : "EyeR");
      if (!eye) continue;
      const rim = new Mesh(new TorusGeometry(0.249, 0.032, 10, 48), frame);
      rim.position.set(eye.position.x, eye.position.y, 0.813).sub(mid);
      glasses.add(rim);
      bar(new Vector3(side * 0.55, 0.05, 0.813), new Vector3(side * 0.975, 0.05, 0.18));
      bar(new Vector3(side * 0.975, 0.05, 0.18), new Vector3(side * 0.977, 0.015, -0.12));
    }
    bar(new Vector3(-0.062, 0.06, 0.813), new Vector3(0.062, 0.06, 0.813));
  }
}
