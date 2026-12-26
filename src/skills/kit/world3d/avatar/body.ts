import { isPlush, plush } from "./plush";
import { WALK } from "./walk";
import { Color, Group, LatheGeometry, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector2, type Object3D } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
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

/** How one leg bends in a step (side -1 left, 1 right). */
export function legAngles(stride: number, swing: number | undefined, sit: number, side: number) {
  const angle = stride * WALK.hipAngle * (1 - sit);
  const swingFoot = Math.max(0, (swing ?? 0) * side) * (1 - sit);
  const lift = swingFoot * swingFoot;
  // Equal-length links: splitting the bend around the stride angle keeps
  // the ankle on its arc without translating the hip or stretching the leg.
  const bend = Math.acos(1 - WALK.lift * lift / WALK.legLength);
  return {
    hip: angle * side - bend - sit * 1.4,
    knee: 2 * bend,
    foot: (swing === undefined ? -angle * side * 0.7 : -angle * side - bend + WALK.toeAngle * lift) * (1 - sit),
  };
}

/** How far the hips sink as the legs spread, so the standing foot stays on the ground. */
export const legDrop = (stride: number, swing: number | undefined, sit: number) =>
  swing === undefined ? 0 : WALK.legLength * (Math.cos(stride * WALK.hipAngle * (1 - sit)) - 1);

/** Standing on a board: `by` 0..1. The left leg carries, the right one pushes from the front (`sweep` -1) to the back (1), and comes home lifted. */
export interface Kick {
  by: number;
  sweep: number;
  lift: number;
}
/** One foot pushing a scooter: how far it reaches, and how much the other knee gives. */
export const KICK = { reach: 0.62, aside: 0.36, dip: 0.055 } as const;
/** Added to the legs' own angles while a push lasts. */
function kickAngles({ by, sweep, lift }: Kick, side: number) {
  if (side < 0) {
    const bend = Math.acos(1 - (KICK.dip * by) / WALK.legLength);
    return { hip: -bend, knee: 2 * bend, foot: -bend, aside: 0 };
  }
  const hip = sweep * KICK.reach * by;
  const knee = lift * 0.95 * by;
  return { hip, knee, foot: -(hip + knee) * 0.75, aside: KICK.aside * by };
}

/** Scene units. The waist overlaps the shirt hem and the rotating thigh caps. */
export function buildLowerBody(body: Group, clothes: Clothes, hover = false) {
  const pants = clothes.pants ?? clothes.suit;
  const cloth = fabric(pants);
  const cuff = fabric(pants, 0.78);
  const shoe = fabric(clothes.shoes ?? clothes.shoe);
  const boots = clothes.shoesStyle === "boots";
  const sandals = clothes.shoesStyle === "sandals";
  const hightops = clothes.shoesStyle === "hightops";
  const shorts = !(hover && !clothes.pants) && clothes.pantsStyle === "shorts";
  /* Below short trousers the legs are Koda's own. */
  const leg = shorts ? fabric(clothes.suit) : cloth;
  const sole = fabric(boots ? "#49364b" : sandals ? clothes.shoes ?? clothes.shoe : clothes.sole);
  const trim = boots ? fabric("#fff2cd") : sandals ? fabric("#ffebcd") : sole;
  const robot = hover && !clothes.pants;
  const half = WALK.legLength / 2;
  // The belt covers both hip pivots and extends under the shirt or robot shell.
  oval(body, cloth, 0, 0.495, 0, 0.306, 0.123, 0.20).name = "waist";
  const legs = [-1, 1].map(side => {
    const hip = new Group();
    hip.name = side < 0 ? "hip-left" : "hip-right";
    hip.position.set(side * 0.164, 0.46, 0);
    body.add(hip);
    const knee = new Group();
    knee.name = side < 0 ? "knee-left" : "knee-right";
    knee.position.y = -half;
    hip.add(knee);
    // Rounded ends overlap through the entire bend, including the back of the knee.
    const thigh = section(hip, cloth, 1.09, [
      [0, -half - 0.123], [0.078, -half - 0.101], [0.12, -half - 0.06],
      [0.136, -half], [0.146, -0.05], [0.145, 0.015], [0.13, 0.06], [0, 0.10],
    ]);
    const shin = section(knee, leg, 1.09, [
      [0, -0.145], [0.102, -0.145], [0.12, -0.113], [0.136, 0],
      [0.122, 0.06], [0.08, 0.10], [0, 0.124],
    ]);
    if (robot) {
      thigh.scale.set(0.78, 1, 0.85);
      shin.scale.set(0.76, 1, 0.83);
      oval(knee, sole, side * 0.103, 0, 0, 0.018, 0.053, 0.053);
    } else {
      if (shorts) section(hip, cuff, 1.09, [[0.13, -half - 0.03], [0.158, -half - 0.024], [0.156, -half + 0.045], [0.136, -half + 0.05]]);
      else section(knee, cuff, 1.09, [[0.11, -0.108], [0.13, -0.105], [0.134, -0.056], [0.119, -0.051]]);
    }
    // Pockets follow the thigh. Trim below the knee follows the shin.
    if (!robot && clothes.pantsStyle === "cargo") {
      const pocket = new Mesh(new RoundedBoxGeometry(0.134, 0.124, 0.05, 3, 0.018), cuff);
      pocket.position.set(side * 0.094, -0.132, 0.111);
      pocket.rotation.y = side * 0.71;
      hip.add(pocket);
      const flap = new Mesh(new RoundedBoxGeometry(0.14, 0.045, 0.023, 3, 0.009), cloth);
      flap.position.set(0, 0.04, 0.027);
      pocket.add(flap);
      oval(flap, sole, 0, 0, 0.012, 0.01, 0.01, 0.005);
    } else if (!robot && clothes.pantsStyle === "track") {
      const stripe = fabric("#fff8e7");
      for (const angle of [0.78, 1.05]) {
        const start = side * angle - 0.08;
        const trim = new Mesh(new LatheGeometry([
          new Vector2(0.141, -half), new Vector2(0.143, -0.16),
          new Vector2(0.151, -0.05), new Vector2(0.15, 0.015),
        ], 4, start, 0.16), stripe);
        trim.scale.z = 1.09;
        hip.add(trim);
        const lower = new Mesh(new LatheGeometry([
          new Vector2(0.138, -0.056), new Vector2(0.141, 0),
        ], 4, start, 0.16), stripe);
        lower.scale.z = 1.09;
        knee.add(lower);
      }
    }
    const foot = new Group();
    foot.position.set(0, -half, 0);
    foot.rotation.y = side * 0.08;
    knee.add(foot);
    foot.name = side < 0 ? "shoe-left" : "shoe-right";
    if (clothes.shoesStyle && isPlush(clothes.shoesStyle)) {
      const toe = plush(clothes.shoesStyle, clothes.shoes ?? clothes.shoe);
      toe.position.set(0, 0.061, 0.192);
      toe.scale.set(0.272, 0.221, 0.238);
      foot.add(toe);
    }
    if (boots) {
      // The shaft follows the shin while the toe flexes with the foot.
      section(knee, shoe, 1.09, [[0.11, -0.188], [0.143, -0.138], [0.15, 0.017], [0.12, 0.022]]);
      section(knee, trim, 1.09, [[0.14, -0.018], [0.157, -0.014], [0.157, 0.032], [0.13, 0.037]]);
    }
    if (hightops) {
      section(knee, shoe, 1.09, [[0.11, -0.188], [0.138, -0.142], [0.143, -0.06], [0.118, -0.054]]);
      section(knee, trim, 1.09, [[0.138, -0.082], [0.148, -0.079], [0.147, -0.056], [0.13, -0.052]]);
      oval(foot, trim, 0, 0.0, 0.17, 0.1, 0.075, 0.093);
    }
    if (hover && !clothes.shoes) {
      const pod = new Mesh(new RoundedBoxGeometry(0.31, 0.224, 0.43, 3, 0.09), shoe);
      pod.position.set(0, 0.086, 0.045);
      foot.add(pod);
      oval(foot, cloth, 0, 0.19, 0, 0.119, 0.035, 0.134);
      oval(foot, sole, 0, 0.214, 0, 0.086, 0.023, 0.10);
    } else if (sandals) {
      oval(foot, trim, 0, 0.002, 0.044, 0.14, 0.082, 0.2);
      for (const z of [0.045, 0.167]) {
        const strap = new Mesh(new TorusGeometry(1, 0.12, 10, 28, Math.PI), shoe);
        strap.position.set(0, -0.026, z);
        strap.scale.set(z > 0.1 ? 0.119 : 0.14, z > 0.1 ? 0.097 : 0.126, 0.23);
        foot.add(strap);
      }
      oval(foot, fabric("#ffc04f"), side * 0.082, 0.054, 0.167, 0.022, 0.017, 0.023);
    } else {
      oval(foot, shoe, 0, 0.02, 0.044, 0.147, 0.105, 0.206);
    }
    const base = section(foot, sole, 1.43, [
      [0, -0.095], [0.12, -0.095], [0.144, -0.086], [0.15, -0.065], [0.148, -0.044], [0.13, -0.035], [0, -0.035],
    ]);
    base.position.z = 0.044;
    if (!sandals && !(hover && !clothes.shoes)) {
      for (const z of [0.144, 0.18]) {
        oval(foot, trim, 0, z > 0.15 ? 0.099 : 0.114, z, 0.067, 0.014, 0.015);
      }
    }
    return { hip, knee, foot, side };
  });
  // A walking preview supplies a signed swing phase. Keep the support foot
  // flat and lower the hips as the legs spread. Game jumps own their height.
  // Sitting (0..1) swings both legs forward at the hips, out in front like a
  // toddler on a stool; the feet stay in line with the legs (toes up).
  return (stride: number, swing?: number, sit = 0, kick?: Kick) => {
    for (const { hip, knee, foot, side } of legs) {
      const turn = legAngles(stride, swing, sit, side);
      const push = kick && kickAngles(kick, side);
      hip.rotation.set(turn.hip + (push?.hip ?? 0), 0, side * (push?.aside ?? 0));
      knee.rotation.x = turn.knee + (push?.knee ?? 0);
      foot.rotation.x = turn.foot + (push?.foot ?? 0);
    }
    return legDrop(stride, swing, sit) - (kick ? KICK.dip * kick.by : 0);
  };
}

function plushHoodie(torso: Object3D, style: string, material: MeshStandardMaterial, trim: MeshStandardMaterial, fitted = false) {
  const patch = plush(style, "#fff5e5");
  patch.position.set(0, fitted ? -0.49 : -0.533, fitted ? 0.414 : 0.465);
  patch.scale.set(0.671, 0.614, 0.212);
  torso.add(patch);
  oval(torso, material, 0, -0.03, -0.27, 0.49, 0.27, 0.28);
  for (const side of [-1, 1]) oval(torso, trim, side * 0.196, -0.177, 0.376, 0.032, 0.137, 0.037);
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
  if (model.getObjectByName("Piko")) {
    if (outfit.top) {
      suit.material = fabric(outfit.top);
      if (outfit.topStyle && isPlush(outfit.topStyle)) {
        // The human and robot models ship with their own chest badges.
        for (const part of torso.children) {
          if (/^(Tie|Emblem|Button|Badge|Atom|Core|Beacon|Panel|Audio)/.test(part.name)) part.visible = false;
        }
        plushHoodie(torso, outfit.topStyle, suit.material, fabric(outfit.top, 0.73), true);
      }
    }
    return;
  }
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
    if (outfit.topStyle && isPlush(outfit.topStyle)) {
      plushHoodie(torso, outfit.topStyle, material, trim);
    } else if (outfit.topStyle === "stripes") {
      const white = fabric("#ffffff");
      /* Two white hoops round the chest, just proud of the cloth. */
      section(torso, white, 0.73, [[0.6, -0.74], [0.688, -0.735], [0.678, -0.62], [0.6, -0.615]]).scale.x = 0.91;
      section(torso, white, 0.73, [[0.6, -0.47], [0.667, -0.46], [0.645, -0.35], [0.56, -0.345]]).scale.x = 0.91;
    } else if (outfit.topStyle === "hoodie") {
      const string = fabric("#ffffff");
      /* The hood lies on the back, a soft roll round the neck; one big pocket in front. */
      oval(torso, material, 0, -0.03, -0.27, 0.46, 0.27, 0.26);
      const roll = new Mesh(new TorusGeometry(0.4, 0.085, 12, 36), trim);
      roll.position.set(0, -0.02, 0);
      roll.rotation.x = Math.PI / 2 + 0.12;
      roll.scale.y = 0.84;
      torso.add(roll);
      const pocket = oval(torso, trim, 0, -0.72, 0.4, 0.31, 0.155, 0.1);
      pocket.rotation.x = 0.1;
      for (const side of [-1, 1]) {
        oval(torso, string, side * 0.13, -0.24, 0.425, 0.019, 0.13, 0.02).rotation.x = -0.32;
        oval(torso, string, side * 0.13, -0.37, 0.466, 0.032, 0.032, 0.032);
      }
    } else {
    const zip = fabric("#fff4db");
    oval(torso, zip, 0, -0.535, 0.478, 0.019, 0.412, 0.032).rotation.x = -0.11;
    oval(torso, fabric("#ffc04f"), 0, -0.28, 0.493, 0.046, 0.074, 0.027);
    for (const side of [-1, 1]) {
      const pocket = oval(torso, trim, side * 0.355, -0.643, 0.398, 0.027, 0.154, 0.027);
      pocket.rotation.z = side * 0.61;
      pocket.rotation.y = side * 0.48;
    }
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
