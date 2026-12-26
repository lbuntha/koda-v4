import { backAccessory, isPlush, plush } from "./plush";
import { Color, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, type Object3D } from "three";
import type { Outfit } from "../../../../lib/wardrobe";
import { BAG } from "../activities/wearables";

/** Hats that hide the top of the head: tall hair stays under them. */
const COVERS = new Set(["cap", "beanie", "sunhat", "party"]);
/** Parts of a child's head that are not hair. Everything else goes when other hair is worn. */
const FACE = /^(Face|Hair$|Ear|Eye|Nose|Brow|Mouth|Tongue|Tooth|Cheek|Freckle|koda-)/;

function painter(parent: Object3D) {
  return (color: string, x: number, y: number, z: number, w: number, h: number, d: number, turn = 0) => {
    const mesh = new Mesh(new SphereGeometry(1, 24, 14), new MeshStandardMaterial({ color, roughness: 0.78 }));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.rotation.z = turn;
    parent.add(mesh);
    return mesh;
  };
}

/**
 * Hair from the Shop, for every avatar. A child's own hair is swapped for it;
 * an animal or a robot wears it on top of the head, like a hat.
 */
export function wearHair(head: Object3D, outfit: Outfit) {
  const color = outfit.hair;
  if (!color) return;
  const own = head.getObjectByName("Hair");
  if (own) {
    for (const part of head.children) if (!FACE.test(part.name)) part.visible = false;
    const painted = new MeshStandardMaterial({ color, roughness: 0.78 });
    for (const name of ["Hair", "BrowL", "BrowR"]) {
      const part = head.getObjectByName(name);
      if (part instanceof Mesh) part.material = painted;
    }
  }
  const hair = new Group();
  hair.name = "koda-hair";
  head.add(hair);
  /* The square robots: their head is a box, so hair sits higher and wider. */
  if (head.getObjectByName("Shell")) {
    hair.position.y = 0.24;
    hair.scale.set(1.2, 1, 1.15);
  }
  const tall = new Group();
  tall.name = "koda-hair-tall";
  tall.visible = !(outfit.hat && (COVERS.has(outfit.hatStyle ?? "cap") || isPlush(outfit.hatStyle)));
  hair.add(tall);
  const lock = painter(hair);
  const top = painter(tall);
  const ribbon = `#${new Color(color).offsetHSL(0.45, 0.4, 0.3).getHexString()}`;
  const style = outfit.hairStyle ?? "bob";
  const robot = !!(head.getObjectByName("Shell") ?? head.getObjectByName("Canopy"));

  /* Everyone: a rounded crown, and the back of the head on the animals (a robot's is a shell). */
  lock(color, 0, 0.5, 0.04, 0.79, 0.44, 0.68);
  if (head.getObjectByName("Hood")) lock(color, 0, 0.2, -0.2, 0.98, 0.72, 0.66);

  if (style === "spikes") {
    for (const [x, y, z, turn] of [[-0.5, 0.66, 0.36, 0.7], [-0.26, 0.75, 0.46, 0.35], [0, 0.79, 0.5, 0], [0.26, 0.75, 0.46, -0.35], [0.5, 0.66, 0.36, -0.7]]) lock(color, x, y - 0.08, z, 0.15, 0.22, 0.2, turn);
    for (const [x, y, z, turn] of [[-0.42, 0.88, 0.12, 0.6], [-0.15, 1, 0.16, 0.2], [0.15, 1, 0.16, -0.2], [0.42, 0.88, 0.12, -0.6], [-0.25, 0.93, -0.2, 0.35], [0.25, 0.93, -0.2, -0.35]]) top(color, x, y, z, 0.12, 0.27, 0.13, turn);
    return;
  }
  if (style === "curls") {
    for (let i = 0; i < 7; i++) {
      const a = ((i - 3) * Math.PI) / 8;
      lock(color, 0.7 * Math.sin(a), 0.62 - 0.12 * Math.abs(Math.sin(a)), 0.08 + 0.5 * Math.cos(a), 0.21, 0.2, 0.19);
    }
    for (const side of [-1, 1]) for (const [x, y, z] of [[0.82, 0.32, 0], [0.86, 0.02, -0.12], [0.8, -0.26, -0.2]]) lock(color, side * x, y, z, 0.21, 0.22, 0.24);
    for (const [x, y, z] of [[-0.4, 0.86, 0.15], [0, 0.96, 0.18], [0.4, 0.86, 0.15], [-0.22, 0.92, -0.18], [0.22, 0.92, -0.18]]) top(color, x, y, z, 0.27, 0.23, 0.27);
    return;
  }
  /* A soft fringe, parted a little to one side. */
  lock(color, -0.3, 0.55, 0.45, 0.46, 0.19, 0.25, 0.5);
  lock(color, 0.38, 0.55, 0.42, 0.4, 0.19, 0.25, -0.58);
  if (style === "bob") {
    if (!robot) lock(color, 0, -0.1, -0.36, 0.88, 0.74, 0.5);
    for (const side of [-1, 1]) {
      lock(color, side * 0.8, -0.05, -0.06, 0.2, 0.6, 0.34, side * 0.06);
      lock(color, side * 0.75, -0.5, -0.08, 0.24, 0.22, 0.33);
    }
  } else if (style === "pigtails") {
    for (const side of [-1, 1]) {
      lock(ribbon, side * 0.88, 0.12, -0.22, 0.17, 0.12, 0.2, side * 0.5);
      lock(color, side * 1.02, -0.14, -0.24, 0.22, 0.3, 0.22, side * 0.35);
      lock(color, side * 1.08, -0.46, -0.22, 0.16, 0.26, 0.17, side * 0.05);
    }
  } else {
    /* One ponytail, high at the back and to the side, so it shows from the front. */
    top(ribbon, 0.36, 0.88, -0.3, 0.17, 0.14, 0.17, -0.5);
    top(color, 0.6, 0.98, -0.36, 0.3, 0.22, 0.24, -0.45);
    top(color, 0.86, 0.72, -0.4, 0.2, 0.34, 0.22, 0.3);
    lock(color, 0.92, 0.3, -0.42, 0.14, 0.32, 0.17, 0.05);
  }
}

/** A school bag from the Shop, on the back. One group, so a place can put it down. */
export function wearBag(torso: Object3D, outfit: Outfit) {
  const color = outfit.bag;
  if (!color) return;
  const bag = new Group();
  bag.name = BAG;
  bag.position.set(0, -0.5, 0);
  torso.add(bag);
  const part = painter(bag);
  const deep = `#${new Color(color).multiplyScalar(0.62).getHexString()}`;
  const strap = (r: number, squash: number) => {
    const mesh = new Mesh(new TorusGeometry(r, 0.045, 8, 32), new MeshStandardMaterial({ color: deep, roughness: 0.8 }));
    mesh.name = "strap";
    mesh.scale.z = squash;
    bag.add(mesh);
    return mesh;
  };
  if (outfit.bagStyle === "satchel") {
    /* Hangs at the side, its strap across the chest. */
    part(color, 0.72, -0.28, 0.12, 0.2, 0.27, 0.32);
    part(deep, 0.78, -0.17, 0.12, 0.17, 0.17, 0.33);
    part("#ffffff", 0.95, -0.22, 0.12, 0.03, 0.05, 0.05);
    const across = strap(0.72, 1);
    across.rotation.set(0, Math.PI / 2, 0);
    across.rotation.order = "ZYX";
    across.rotation.z = -0.8;
    across.scale.set(0.74, 1, 1);
    across.position.y = 0.05;
    return;
  }
  const style = outfit.bagStyle;
  if (style && style !== "backpack") {
    const outer = isPlush(style) ? plush(style, color) : backAccessory(style, color);
    outer.rotation.y = Math.PI;
    outer.position.z = -0.605;
    bag.add(outer);
  } else {
    part(color, 0, 0.02, -0.66, 0.46, 0.5, 0.27);
    part(deep, 0, -0.16, -0.87, 0.31, 0.23, 0.12);
    part("#ffffff", 0, -0.08, -0.985, 0.05, 0.035, 0.025);
    part(deep, 0, 0.5, -0.66, 0.1, 0.09, 0.05);
  }
  for (const side of [-1, 1]) {
    const band = strap(0.42, 1);
    band.position.set(side * 0.33, 0.12, -0.03);
    band.rotation.y = Math.PI / 2;
    band.scale.set(1.24, 1, 1.4);
  }
}
