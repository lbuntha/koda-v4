import { Box3, BufferAttribute, Color, Group, Mesh, MeshStandardMaterial, BoxGeometry, Vector3, type BufferGeometry, type Object3D } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Outfit, Wearable, WearableStyle } from "../../../../lib/wardrobe";
import { dressModel } from "./accessories";
import { buildLowerBody, fitUpperBody } from "./body";
import { AVATAR_CLOTHES } from "./clothes";
import { disposeTree } from "./loadAvatar";

/** A colour no child's clothes use: marks the parts of a half-dressed form to leave out. */
const LEFT_OUT = "#01fe03";

function named(name: string, parent: Object3D, x = 0, y = 0) {
  const g = new Group();
  g.name = name;
  g.position.set(x, y, 0);
  parent.add(g);
  return g;
}

/** An empty shop form with the landmarks the clothes hang on. */
function form() {
  const model = new Group();
  const head = named("Head", model);
  const torso = named("Torso", model);
  named("EyeL", head, -0.311, 0.05);
  named("EyeR", head, 0.311, 0.05);
  named("ArmL", torso);
  named("ArmR", torso);
  const suit = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshStandardMaterial());
  suit.name = "Suit";
  suit.visible = false;
  model.add(suit);
  return model;
}

/**
 * Many small shapes → one mesh with its colours painted on, so a full shop is a
 * few dozen draws and not a thousand. The shapes given are used up.
 */
export function bake(root: Object3D, keep: (mesh: Mesh) => boolean = () => true): Mesh {
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert();
  const parts: BufferGeometry[] = [];
  root.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !mesh.visible || !keep(mesh)) return;
    const part = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    for (const name of Object.keys(part.attributes)) if (name !== "position" && name !== "normal") part.deleteAttribute(name);
    part.applyMatrix4(back.clone().multiply(mesh.matrixWorld));
    const { r, g, b } = (mesh.material as MeshStandardMaterial).color;
    const count = part.attributes.position.count;
    const paint = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) paint.set([r, g, b], i * 3);
    part.setAttribute("color", new BufferAttribute(paint, 3));
    parts.push(part);
  });
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  root.removeFromParent();
  disposeTree(root);
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.74 }));
  mesh.castShadow = true;
  return mesh;
}

/**
 * One piece of clothing on its own, to look at in a shop: the same shapes Koda
 * wears, so what is on the shelf is what the child gets. Fitted into a box of
 * `size`, its middle at the origin.
 */
export function buildGarment(kind: Wearable, color: string, style: WearableStyle | undefined, size: number): Group {
  const base = AVATAR_CLOTHES.bear;
  let mesh: Mesh;
  if (kind === "hat" || kind === "glasses") {
    const model = form();
    dressModel(model, { [kind]: color, [`${kind}Style`]: style } as Outfit);
    mesh = bake(model);
  } else if (kind === "top") {
    const model = form();
    fitUpperBody(model, { top: color, topStyle: style } as Outfit);
    mesh = bake(model);
  } else {
    const body = new Group();
    const shoes = kind === "shoes";
    buildLowerBody(body, { ...base, suit: LEFT_OUT, pants: shoes ? LEFT_OUT : color, shoes: shoes ? color : LEFT_OUT, sole: shoes ? base.sole : LEFT_OUT, ...(style && { [shoes ? "shoesStyle" : "pantsStyle"]: style }) } as Parameters<typeof buildLowerBody>[1]);
    /* Trousers: everything but the feet. Shoes: everything but the legs. Legs that show (shorts) belong to neither. */
    const out = [1, 0.78].map((shade) => new Color(LEFT_OUT).multiplyScalar(shade));
    const inShoe = (node: Object3D | null): boolean => Boolean(node && (node.name.startsWith("shoe-") || inShoe(node.parent)));
    mesh = bake(body, (m) => {
      if (!shoes && inShoe(m)) return false;
      const c = (m.material as MeshStandardMaterial).color;
      return !out.some((o) => Math.abs(o.r - c.r) + Math.abs(o.g - c.g) + Math.abs(o.b - c.b) < 1e-4);
    });
  }
  const box = new Box3().setFromObject(mesh);
  const middle = box.getCenter(new Vector3());
  const span = box.getSize(new Vector3());
  mesh.geometry.translate(-middle.x, -middle.y, -middle.z);
  mesh.scale.setScalar(size / Math.max(span.x, span.y));
  const piece = new Group();
  piece.add(mesh);
  return piece;
}
