import { Color, Group, LatheGeometry, Mesh, MeshStandardMaterial, SphereGeometry, Vector2, type Object3D } from "three";
import type { Outfit } from "../../../../lib/wardrobe";
import type { AVATAR_CLOTHES } from "./clothes";

type Clothes = (typeof AVATAR_CLOTHES)[keyof typeof AVATAR_CLOTHES] & Outfit;
const fabric = (color: string, shade = 1) =>
  new MeshStandardMaterial({ color: new Color(color).multiplyScalar(shade), roughness: 0.78 });

// A rounded section spun about the vertical axis. Points run from bottom to top.
function section(parent: Object3D, material: MeshStandardMaterial, depth: number, points: [number, number][]) {
  const mesh = new Mesh(new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), 28), material);
  mesh.scale.z = depth;
  parent.add(mesh);
  return mesh;
}

function oval(parent: Object3D, material: MeshStandardMaterial, x: number, y: number, z: number, w: number, h: number, d: number) {
  const mesh = new Mesh(new SphereGeometry(1, 24, 16), material);
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  return mesh;
}

/** Scene units. The waist overlaps the shirt hem and the rotating thigh caps. */
export function buildLowerBody(body: Group, clothes: Clothes) {
  const pants = clothes.pants ?? clothes.suit;
  const cloth = fabric(pants);
  const cuff = fabric(pants, 0.78);
  const shoe = fabric(clothes.shoes ?? clothes.shoe);
  const sole = fabric(clothes.sole);
  oval(body, cloth, 0, 0.488, 0, 0.301, 0.10, 0.184);
  const legs = [-1, 1].map(side => {
    const hip = new Group();
    hip.position.set(side * 0.164, 0.46, 0);
    body.add(hip);
    section(hip, cloth, 1.09, [
      [0, -0.32], [0.102, -0.32], [0.12, -0.295], [0.137, -0.16],
      [0.146, -0.05], [0.145, 0.015], [0.13, 0.06], [0, 0.09],
    ]);
    section(hip, cuff, 1.09, [[0.11, -0.29], [0.13, -0.287], [0.134, -0.238], [0.119, -0.233]]);
    const foot = new Group();
    foot.position.set(0, -0.365, 0);
    foot.rotation.y = side * 0.08;
    hip.add(foot);
    oval(foot, shoe, 0, 0.02, 0.044, 0.147, 0.105, 0.206);
    const base = section(foot, sole, 1.43, [
      [0, -0.095], [0.12, -0.095], [0.144, -0.086], [0.15, -0.065], [0.148, -0.044], [0.13, -0.035], [0, -0.035],
    ]);
    base.position.z = 0.044;
    for (const z of [0.144, 0.18]) {
      oval(foot, sole, 0, z > 0.15 ? 0.099 : 0.114, z, 0.067, 0.014, 0.015);
    }
    return { hip, foot, side };
  });
  // A walking preview supplies a signed swing phase. Keep the support foot
  // flat and lower the hips as the legs spread. Game jumps own their height.
  // Sitting (0..1) swings both legs forward at the hips, out in front like a
  // toddler on a stool; the feet stay in line with the legs (toes up).
  return (stride: number, swing?: number, sit = 0) => {
    for (const { hip, foot, side } of legs) {
      hip.rotation.x = stride * side * 0.60 * (1 - sit) - sit * 1.4;
      const lift = Math.max(0, (swing ?? 0) * side);
      hip.position.y = 0.46 + 0.064 * lift;
      foot.rotation.x = (swing === undefined ? -(stride * side * 0.60) * 0.7 : -hip.rotation.x + 0.15 * lift) * (1 - sit);
    }
    return swing === undefined ? 0 : 0.365 * (Math.cos(legs[0].hip.rotation.x) - 1);
  };
}

/** GLB units. Shared landmarks keep long ears and accessories out of the sizing calculation. */
export function fitUpperBody(model: Group, outfit: Outfit) {
  const torso = model.getObjectByName("Torso");
  const head = model.getObjectByName("Head");
  const suit = model.getObjectByName("Suit");
  if (!torso || !head || !(suit instanceof Mesh)) throw new Error("Missing Koda body landmarks");
  model.scale.setScalar(0.5);
  model.position.set(0, 1.405, 0);
  head.position.set(0, -0.025, 0.018);
  torso.position.set(0, -0.82, 0);
  for (const name of ["FootL", "FootR", "SleeveL", "SleeveR", "Suit"]) {
    const part = model.getObjectByName(name);
    if (part) part.visible = false;
  }
  const material = outfit.top ? fabric(outfit.top) : suit.material;
  section(torso, material, 0.73, [
    [0, -0.965], [0.51, -0.965], [0.621, -0.94], [0.665, -0.88],
    [0.68, -0.735], [0.658, -0.46], [0.615, -0.225], [0.555, -0.08],
    [0.45, 0.025], [0.29, 0.09], [0, 0.105],
  ]).scale.x = 0.91;
  // Join the shoulders under the chin even at the extremes of a speaking nod.
  oval(torso, outfit.top ? fabric(outfit.top, 0.8) : material, 0, -0.045, 0, 0.45, 0.159, 0.373);
  const belly = torso.getObjectByName("Belly");
  if (belly) {
    belly.visible = !outfit.top;
    belly.position.set(0, -0.537, 0.36);
    belly.scale.set(0.402, 0.38, 0.178);
  }
  if (outfit.top) {
    const trim = fabric(outfit.top, 0.73);
    section(torso, trim, 0.73, [[0.60, -0.945], [0.662, -0.936], [0.681, -0.848], [0.655, -0.84]]).scale.x = 0.91;
    const zip = fabric("#fff4db");
    oval(torso, zip, 0, -0.535, 0.478, 0.019, 0.412, 0.032).rotation.x = -0.11;
    oval(torso, fabric("#ffc04f"), 0, -0.28, 0.493, 0.046, 0.074, 0.027);
    for (const side of [-1, 1]) {
      const pocket = oval(torso, trim, side * 0.355, -0.643, 0.398, 0.027, 0.154, 0.027);
      pocket.rotation.z = side * 0.61;
      pocket.rotation.y = side * 0.48;
    }
  }
  for (const side of [-1, 1]) {
    const arm = torso.getObjectByName(side < 0 ? "ArmL" : "ArmR");
    if (!arm) continue;
    arm.position.set(side * 0.62, -0.20, 0);
    const sleeve = section(arm, material, 1.1, [
      [0, -0.602], [0.142, -0.602], [0.162, -0.57], [0.181, -0.37],
      [0.197, -0.155], [0.192, -0.018], [0.164, 0.066], [0.112, 0.119], [0, 0.144],
    ]);
    sleeve.rotation.z = side * 0.215;
    if (outfit.top) {
      const band = section(arm, fabric(outfit.top, 0.73), 1.1, [[0.14, -0.602], [0.168, -0.595], [0.176, -0.51], [0.156, -0.505]]);
      band.rotation.z = sleeve.rotation.z;
    }
  }
}
