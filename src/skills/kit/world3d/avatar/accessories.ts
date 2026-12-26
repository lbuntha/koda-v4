import { eyewear, isPlush, plush } from "./plush";
import { CapsuleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Path, Shape, SphereGeometry, TorusGeometry, Vector3, type Object3D } from "three";
import type { Outfit } from "../../../../lib/wardrobe";
import { CAP, GLASSES } from "../activities/wearables";
import { wearBag, wearHair } from "./hairAndBags";

/** Five soft points round the middle, as an outline (star glasses). */
function starPath<P extends Path>(path: P, outer: number, inner: number): P {
  for (let i = 0; i <= 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) path.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else path.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return path;
}

/** Work in the original GLB's local coordinates, before any scene-specific scaling. */
export function dressModel(model: Object3D, outfit: Outfit) {
  const head = model.getObjectByName("Head");
  const torso = model.getObjectByName("Torso");
  if (!head || !torso) return;
  wearHair(head, outfit);
  wearBag(torso, outfit);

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
    // Leave room for a full fringe under fitted hats.
    if (head.userData.hatScale && [undefined, "cap", "sunhat", "beanie"].includes(outfit.hatStyle)) {
      cap.scale.set(head.userData.hatScale, 1, head.userData.hatScale);
    }
    head.add(cap);
    const part = (color: string, x: number, y: number, z: number, w: number, h: number, d: number) => oval(cap, color, x - mid.x, y - mid.y, z - mid.z, w, h, d);
    if (outfit.hatStyle && isPlush(outfit.hatStyle)) {
      part(outfit.hat, 0, 0.65, 0.08, 0.815, 0.44, 0.74);
      part(outfit.hat, 0, 0.55, 0.08, 0.854, 0.118, 0.775);
      const toy = plush(outfit.hatStyle, outfit.hat);
      toy.position.set(0, 0.209, 0.308);
      toy.scale.set(0.94, 0.79, 0.62);
      cap.add(toy);
    } else if (outfit.hatStyle === "beanie") {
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
    } else if (outfit.hatStyle === "crown") {
      const cloth = new MeshStandardMaterial({ color: outfit.hat, roughness: 0.4, side: DoubleSide });
      const band = new Mesh(new CylinderGeometry(0.6, 0.56, 0.24, 40, 1, true), cloth);
      band.position.set(0, 0.86 - mid.y, 0.08 - mid.z);
      cap.add(band);
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4;
        const point = new Mesh(new ConeGeometry(0.2, 0.3, 4), cloth);
        point.position.set(0.59 * Math.sin(angle), 1.08 - mid.y, 0.08 - mid.z + 0.59 * Math.cos(angle));
        point.scale.z = 0.25;
        point.rotation.y = angle;
        cap.add(point);
        part("#ffffff", 0.61 * Math.sin(angle), 1.25, 0.08 + 0.61 * Math.cos(angle), 0.055, 0.055, 0.055);
        part("#f9a8c9", 0.6 * Math.sin(angle), 0.87, 0.08 + 0.6 * Math.cos(angle), 0.05, 0.05, 0.05);
      }
    } else if (outfit.hatStyle === "party") {
      const cone = new Mesh(new ConeGeometry(0.44, 0.86, 36), new MeshStandardMaterial({ color: outfit.hat }));
      cone.position.set(0, 1.12 - mid.y, 0.08 - mid.z);
      cap.add(cone);
      part("#ffffff", 0, 1.57, 0.08, 0.13, 0.13, 0.13);
      for (let i = 0; i < 16; i++) {
        const angle = (i * Math.PI) / 8;
        part("#ffffff", 0.42 * Math.sin(angle), 0.73, 0.08 + 0.42 * Math.cos(angle), 0.085, 0.07, 0.085);
      }
      for (const [turn, y] of [[-0.5, 0.95], [0.45, 1.02], [0, 1.2], [2.2, 1], [3.6, 1.08]]) {
        const r = 0.44 * (1.55 - y) / 0.86 + 0.005;
        part("#ffffff", r * Math.sin(turn), y, 0.08 + r * Math.cos(turn), 0.05, 0.05, 0.03);
      }
    } else if (outfit.hatStyle === "bow") {
      for (const side of [-1, 1]) {
        part(outfit.hat, side * 0.27, 0.95, 0.3, 0.29, 0.2, 0.12).rotation.z = side * 0.32;
        part("#ffffff", side * 0.29, 0.955, 0.4, 0.13, 0.06, 0.03).rotation.z = side * 0.32;
      }
      part(outfit.hat, 0, 0.92, 0.35, 0.11, 0.13, 0.13);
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
    if (outfit.glassesStyle && ["heart", "cloud", "flower", "kittyphones", "bunnyphones"].includes(outfit.glassesStyle)) {
      glasses.add(eyewear(outfit.glassesStyle, outfit.glasses));
      return;
    }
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
      let shape: TorusGeometry | ExtrudeGeometry = new TorusGeometry(0.249, 0.032, 10, 48);
      if (outfit.glassesStyle === "square") {
        shape = new TorusGeometry(0.31, 0.036, 8, 4);
        shape.rotateZ(Math.PI / 4);
        shape.scale(1.08, 0.94, 1);
      } else if (outfit.glassesStyle === "star") {
        const star = starPath(new Shape(), 0.33, 0.215);
        star.holes.push(starPath(new Path(), 0.25, 0.163));
        shape = new ExtrudeGeometry(star, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 });
      }
      const rim = new Mesh(shape, frame);
      rim.position.set(eye.position.x, eye.position.y, 0.813).sub(mid);
      glasses.add(rim);
      bar(new Vector3(side * 0.55, 0.05, 0.813), new Vector3(side * 0.975, 0.05, 0.18));
      bar(new Vector3(side * 0.975, 0.05, 0.18), new Vector3(side * 0.977, 0.015, -0.12));
    }
    bar(new Vector3(-0.062, 0.06, 0.813), new Vector3(0.062, 0.06, 0.813));
  }
}
