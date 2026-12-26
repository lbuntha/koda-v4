import {
  Color,
  ConeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  CatmullRomCurve3,
  Vector3,
  type BufferGeometry,
} from "three";
import { bake } from "../bake";
import type { Outfit } from "../../../../lib/wardrobe";

const ink = "#382640",
  milk = "#fff8ec",
  pink = "#ff789f",
  gold = "#ffb12c";
const sides = [-1, 1];
const plushStyles = [
  "bunny",
  "teddy",
  "kitty",
  "panda",
  "berry",
  "unicorn",
  "frog",
  "dino",
  "bee",
  "penguin",
  "chick",
  "puppy",
];
export const isPlush = (style?: string) => !!style && plushStyles.includes(style);

/** Soft toy parts are merged once, including the eyes, blush and embroidery. */
function kit() {
  const root = new Group();
  function add(geo: BufferGeometry, c: string, x: number, y: number, z: number) {
    const part = new Mesh(geo, new MeshStandardMaterial({ color: c }));
    part.position.set(x, y, z);
    root.add(part);
    return part;
  }
  function dot(c: string, x: number, y: number, z: number, w: number, h = w, d = w, tilt = 0) {
    const m = add(new SphereGeometry(1, 12, 8), c, x, y, z);
    m.scale.set(w, h, d);
    m.rotation.z = tilt;
    return m;
  }
  function line(c: string, r: number, points: number[][], closed = false) {
    const curve = new CatmullRomCurve3(
      points.map(([x, y, z]) => new Vector3(x, y, z)),
      closed,
    );
    return add(new TubeGeometry(curve, points.length * 4, r, 6, closed), c, 0, 0, 0);
  }
  return { root, dot, line, add };
}

/** The face is one unit wide, looking along +Z. */
export function plush(style: string, color: string, pet = false) {
  const { root, dot, add, line } = kit();
  const dark = "#" + new Color(color).multiplyScalar(0.52).getHexString();
  const panda = style === "panda",
    berry = style === "berry",
    frog = style === "frog";
  const ears = panda ? ink : dark;
  dot(color, 0, 0, 0, 0.5, 0.415, 0.385);
  if (style === "penguin") dot(milk, 0, -0.05, 0.16, 0.41, 0.32, 0.24);
  if (style === "unicorn") {
    add(new ConeGeometry(0.102, 0.34, 12), gold, 0, 0.51, 0.09);
    for (let i = 0; i < 3; i++) dot([pink, "#5cdae3", "#ffdb7f"][i], (i - 1) * 0.127, 0.345, 0.18, 0.095, 0.1, 0.092);
  }
  if (style === "dino")
    for (let i = -1; i <= 1; i++)
      add(new ConeGeometry(0.105, 0.25, 8), gold, i * 0.22, 0.427 - Math.abs(i) * 0.055, 0).rotation.z = -i * 0.41;
  if (berry) {
    for (let i = -2; i <= 2; i++) dot("#47a96a", i * 0.095, 0.375, 0.07, 0.08, 0.17, 0.083, -i * 0.77);
    for (let i = -2; i <= 2; i++)
      dot("#ffec9d", i * 0.124, 0.21 - Math.abs(i) * 0.034, 0.326 - Math.abs(i) * 0.014, 0.02, 0.033, 0.025);
  }
  if (style === "chick") dot(gold, 0.02, 0.415, 0, 0.056, 0.122, 0.04, -0.52);
  for (const s of sides) {
    if (style === "teddy" || panda) {
      dot(ears, s * 0.336, 0.305, 0, 0.177, 0.184, 0.12);
      dot(panda ? "#846781" : "#ffcfad", s * 0.34, 0.32, 0.081, 0.105, 0.108, 0.05);
    }
    if (style === "kitty" || style === "unicorn") {
      add(new ConeGeometry(0.197, 0.353, 12), color, s * 0.311, 0.352, 0.02).rotation.z = -s * 0.33;
      add(new ConeGeometry(0.104, 0.206, 12), pink, s * 0.321, 0.349, 0.115).rotation.z = -s * 0.33;
    }
    if (style === "bunny") {
      dot(color, s * 0.204, 0.552, 0, 0.143, 0.369, 0.119, -s * 0.227);
      dot(milk, s * 0.204, 0.58, 0.081, 0.074, 0.248, 0.044, -s * 0.227);
    }
    if (style === "puppy") dot(dark, s * 0.448, 0.028, 0.047, 0.135, 0.318, 0.162, s * 0.23);
    if (style === "bee") {
      line(ink, 0.018, [
        [s * 0.12, 0.32, 0],
        [s * 0.18, 0.46, 0],
        [s * 0.26, 0.54, 0],
      ]);
      dot(ink, s * 0.26, 0.55, 0, 0.065);
      dot(ink, s * 0.418, 0.02, 0, 0.082, 0.223, 0.219);
    }
    if (frog) {
      dot(color, s * 0.236, 0.304, 0.053, 0.163);
      dot(milk, s * 0.236, 0.32, 0.124, 0.124);
    }
    if (panda) dot(ink, s * 0.18, 0.04, 0.32, 0.111, 0.138, 0.05, s * 0.45);
    const x = s * (frog ? 0.236 : 0.18),
      y = frog ? 0.32 : 0.038,
      z = frog ? 0.232 : panda ? 0.376 : 0.359;
    dot(ink, x, y, z, 0.046, 0.064, 0.036);
    dot("#ffffff", x - 0.012, y + 0.022, z + 0.031, 0.016);
    dot(pink, s * 0.278, -0.065, 0.31, 0.071, 0.039, 0.022);
    if (style === "kitty")
      for (const h of [-0.1, -0.035])
        line(ink, 0.008, [
          [s * 0.287, h, 0.316],
          [s * 0.36, h, 0.28],
          [s * 0.42, h * 1.27, 0.253],
        ]);
  }
  if (style === "chick" || style === "penguin") dot("#ff9028", 0, -0.046, 0.4, 0.098, 0.054, 0.052);
  else {
    if (["puppy", "teddy", "panda", "kitty", "bunny"].includes(style)) {
      dot(milk, 0, -0.066, 0.371, 0.141, 0.105, 0.04);
      dot(ink, 0, -0.023, 0.412, 0.045, 0.029, 0.018);
    }
    line(ink, 0.012, [
      [-0.066, -0.079, 0.413],
      [0, -0.111, 0.413],
      [0.066, -0.079, 0.413],
    ]);
  }
  if (pet) {
    dot(color, 0, -0.471, -0.04, 0.324, 0.331, 0.298);
    dot(milk, 0, -0.494, 0.141, 0.236, 0.24, 0.138);
    dot(pink, 0, -0.34, 0, 0.327, 0.067, 0.305);
    dot(gold, 0, -0.387, 0.293, 0.061);
    for (const s of sides) {
      dot(style === "chick" ? gold : ears, s * 0.17, -0.73, 0.038, 0.143, 0.102, 0.179);
      dot(color, s * 0.288, -0.458, 0.061, 0.095, 0.163, 0.102, s * 0.38);
    }
    dot(milk, 0, -0.502, -0.327, 0.122);
  }
  return bake(root);
}

export function petModel(color: string, style: Outfit["petStyle"] = "puppy") {
  const pet = plush(style, color, true);
  pet.name = "koda-pet";
  pet.scale.setScalar(0.37);
  pet.position.set(0.57, 0.31, -0.23);
  return pet;
}

export function backAccessory(style: string, color: string) {
  const { root, dot, line, add } = kit();
  if (style === "balloons") {
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.38,
        y = 0.94 - Math.abs(i) * 0.31;
      line(milk, 0.016, [
        [0, -0.15, 0],
        [x * 0.73, 0.27, 0.07],
        [x, y, 0.09],
      ]);
      dot([gold, color, "#7fd5ff"][i + 1], x, y, 0.09, 0.28, 0.36, 0.25);
      dot("#ffffff", x - 0.11, y + 0.12, 0.29, 0.047, 0.084, 0.027, -0.4);
    }
    dot(color, 0, -0.16, 0, 0.295, 0.266, 0.19);
  } else
    for (const s of sides) {
      if (style === "angel") {
        for (let i = 0; i < 5; i++)
          dot(
            i % 2 ? milk : color,
            s * (0.8 - i * 0.096),
            0.34 - i * 0.149,
            0,
            0.59 - i * 0.053,
            0.136,
            0.122,
            -s * (0.68 - i * 0.179),
          );
      } else if (style === "dragon") {
        for (let i = 0; i < 4; i++)
          add(
            new ConeGeometry(0.25, 0.93 - i * 0.115, 6),
            color,
            s * (0.88 - i * 0.143),
            0.31 - i * 0.18,
            0,
          ).rotation.z = -s * (0.91 + i * 0.26);
        line(gold, 0.047, [
          [s * 0.13, -0.17, 0.1],
          [s * 0.65, 0.51, 0.1],
          [s * 1.21, 0.655, 0.1],
        ]);
      } else {
        const fairy = style === "fairy";
        for (const v of [-1, 1]) {
          const r = v === 1 ? 0.69 : 0.48;
          dot(color, s * r, v * 0.272, 0, r, fairy ? 0.212 : 0.373, 0.104, -s * v * 0.57);
          dot(fairy ? "#ffed87" : "#ff9cdb", s * (r + 0.126), v * 0.377, 0.073, r * 0.65, 0.159, 0.058, -s * v * 0.57);
          dot(milk, s * (r + 0.243), v * 0.407, 0.125, 0.059);
        }
      }
      dot(gold, s * 0.054, 0, 0.06, 0.116, 0.206, 0.105);
    }
  return bake(root);
}

export function eyewear(style: string, color: string) {
  const { root, add, dot, line } = kit();
  if (style.endsWith("phones")) {
    const band = add(new TorusGeometry(0.922, 0.067, 8, 32, Math.PI), color, 0, 0.011, -0.48);
    band.scale.y = 0.963;
    for (const s of sides) {
      dot(ink, s * 0.918, 0, -0.48, 0.136, 0.291, 0.277);
      dot(color, s * 1.018, 0, -0.48, 0.132, 0.251, 0.23);
      dot(milk, s * 1.118, 0, -0.48, 0.061, 0.144, 0.14);
      if (style === "bunnyphones") {
        dot(color, s * 0.485, 0.979, -0.48, 0.127, 0.331, 0.093, -s * 0.291);
        dot(milk, s * 0.485, 0.979, -0.415, 0.066, 0.24, 0.042, -s * 0.291);
      } else add(new ConeGeometry(0.204, 0.428, 10), color, s * 0.601, 0.87, -0.48).rotation.z = -s * 0.314;
    }
  } else {
    for (const s of sides) {
      const points = Array.from({ length: 48 }, (_, i) => {
        const a = (i * Math.PI) / 24;
        if (style === "heart")
          return [
            s * 0.314 + 0.283 * Math.sin(a) ** 3,
            0.028 + 0.016 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)),
            0.232,
          ];
        const r = 0.254 + 0.028 * Math.cos((style === "flower" ? 8 : 5) * a);
        return [s * 0.314 + r * Math.cos(a), r * Math.sin(a) * (style === "cloud" ? 0.762 : 1), 0.232];
      });
      line(color, 0.032, points, true);
      line(color, 0.026, [
        [s * 0.57, 0, 0.232],
        [s * 0.86, 0, -0.082],
        [s * 0.95, -0.032, -0.641],
      ]);
      dot(gold, s * 0.58, 0.005, 0.246, 0.04);
    }
    line(color, 0.026, [
      [-0.096, 0.04, 0.232],
      [0, 0.075, 0.232],
      [0.096, 0.04, 0.232],
    ]);
  }
  return bake(root);
}

/** Follow a step behind the avatar. Keep the current floor height on stairs and
 * snap to Koda after a teleport. Reuse vectors throughout the frame loop. */
export function petFollower(pet: Mesh) {
  const at = new Vector3();
  const target = new Vector3();
  const home = pet.position.clone();
  let ready = false;
  return (dt: number) => {
    const parent = pet.parent;
    if (!parent || !pet.visible) {
      ready = false;
      return;
    }
    parent.updateWorldMatrix(true, false);
    target.copy(home).applyMatrix4(parent.matrixWorld);
    if (!ready || target.distanceToSquared(at) > 1.44) at.copy(target);
    ready = true;
    at.lerp(target, 1 - Math.exp(-dt * 9));
    at.y = target.y;
    const height = pet.position.y;
    pet.position.copy(at);
    parent.worldToLocal(pet.position);
    // Leave space for Koda's feet, even on a quick turn.
    pet.position.x = Math.max(0.42, pet.position.x);
    pet.position.z = Math.min(-0.08, pet.position.z);
    pet.position.y = height;
  };
}
