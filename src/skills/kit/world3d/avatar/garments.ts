import { plush } from "./plush";
import { Box3, Color, Group, Mesh, MeshStandardMaterial, BoxGeometry, SphereGeometry, TorusGeometry, Vector3, type Object3D } from "three";
import type { Outfit, Wearable, WearableStyle } from "../../../../lib/wardrobe";
import { dressModel } from "./accessories";
import { buildLowerBody, fitUpperBody } from "./body";
import { AVATAR_CLOTHES } from "./clothes";
import { bake } from "../bake";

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
 * One piece of clothing on its own, to look at in a shop: the same shapes Koda
 * wears, so what is on the shelf is what the child gets. Fitted into a box of
 * `size`, its middle at the origin.
 */
export function buildGarment(kind: Wearable, color: string, style: WearableStyle | undefined, size: number): Group {
  const base = AVATAR_CLOTHES.bear;
  let mesh: Mesh;
  if (kind === "pet") {
    mesh = plush(style ?? "puppy", color, true);
  } else if (kind === "hat" || kind === "glasses") {
    const model = form();
    dressModel(model, { [kind]: color, [`${kind}Style`]: style } as Outfit);
    mesh = bake(model);
  } else if (kind === "hair") {
    /* On a plain shop head, so a child sees at once that it is hair. */
    const model = form();
    const face = new Mesh(new SphereGeometry(1, 28, 18), new MeshStandardMaterial({ color: "#eadcf7" }));
    face.name = "Hood";
    face.position.set(0, -0.04, 0.05);
    face.scale.set(0.76, 0.78, 0.66);
    model.getObjectByName("Head")!.add(face);
    dressModel(model, { hair: color, hairStyle: style } as Outfit);
    mesh = bake(model);
  } else if (kind === "bag") {
    /* Its outside to the child; the long strap makes way for a small handle. */
    const model = form();
    dressModel(model, { bag: color, bagStyle: style } as Outfit);
    if (style === "satchel") {
      const strap = model.getObjectByName("strap") as Mesh;
      strap.geometry.dispose();
      strap.geometry = new TorusGeometry(0.25, 0.035, 8, 28);
      strap.scale.set(1, 1, 1);
      strap.rotation.set(0, Math.PI / 2, 0);
      strap.position.set(0.74, -0.02, 0.12);
    }
    model.rotation.y = style === "satchel" ? -Math.PI / 2 : Math.PI;
    const turned = new Group();
    turned.add(model);
    mesh = bake(turned);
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
