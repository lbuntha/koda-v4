import type { Group, Object3D } from "three";
import type { ArmAim } from "../avatar/rig";

/** How high the deck stands: Koda's shoes are this far off the ground. */
export const SCOOTER_DECK = 0.17;
/** Both paws on the handlebar. */
export const SCOOTER_ARMS: readonly ArmAim[] = [{ x: -1.12, z: 0.1 }, { x: -1.12, z: -0.1 }];
const WHEEL = 0.15;

export interface Scooter {
  root: Group;
  /** Under Koda, going `speed`. `turn`: how hard it steers, -1..1. */
  ride(at: { x: number; y: number; z: number; yaw: number }, speed: number, turn: number, dt: number): void;
  /** Koda stepped off: it stands on its own beside the way. */
  park(): void;
  /** Taken out (true) or put away: it pops in and out. */
  show(on: boolean, dt: number, still?: boolean): void;
}

/** A kick scooter for any place Koda gets about in. `tone` is its colour. */
export function buildScooter(three: typeof import("three"), tone = "#8b5cf6"): Scooter {
  const root = new three.Group();
  root.name = "scooter";
  const mats = new Map<string, import("three").MeshStandardMaterial>();
  const add = (parent: Object3D, geometry: import("three").BufferGeometry, color: string, x = 0, y = 0, z = 0) => {
    let mat = mats.get(color);
    if (!mat) mats.set(color, (mat = new three.MeshStandardMaterial({ color, roughness: 0.5 })));
    const mesh = new three.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } = three;
  const DARK = "#312e81", SILVER = "#dbe1ee";
  add(root, new BoxGeometry(0.46, 0.06, 0.92), tone, 0, SCOOTER_DECK - 0.03, 0);
  add(root, new BoxGeometry(0.36, 0.02, 0.7), DARK, 0, SCOOTER_DECK, 0);
  const wheels: Object3D[] = [];
  const wheel = (parent: Object3D, z: number, y = WHEEL) => {
    const w = new three.Group();
    w.position.set(0, y, z);
    add(w, new TorusGeometry(WHEEL - 0.04, 0.045, 8, 18), DARK).rotation.y = Math.PI / 2;
    add(w, new CylinderGeometry(0.075, 0.075, 0.09, 10), "#f472b6").rotation.z = Math.PI / 2;
    add(w, new BoxGeometry(0.04, 0.2, 0.03), SILVER);
    parent.add(w);
    wheels.push(w);
  };
  wheel(root, -0.56);
  add(root, new BoxGeometry(0.14, 0.03, 0.3), tone, 0, 0.34, -0.55);
  /* The front turns with the handlebar. */
  const front = new three.Group();
  front.position.set(0, 0, 0.58);
  root.add(front);
  wheel(front, 0);
  add(front, new CylinderGeometry(0.035, 0.035, 0.98, 10), SILVER, 0, 0.72, -0.05).rotation.x = -0.1;
  add(front, new BoxGeometry(0.16, 0.24, 0.07), tone, 0, 0.42, -0.01);
  add(front, new CylinderGeometry(0.032, 0.032, 0.76, 10), SILVER, 0, 1.2, -0.1).rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) {
    add(front, new CylinderGeometry(0.05, 0.05, 0.17, 10), "#f472b6", s * 0.36, 1.2, -0.1).rotation.z = Math.PI / 2;
  }
  add(front, new SphereGeometry(0.07, 10, 8), "#f8fafc", 0, 1.08, 0.02);

  let size = 0, steer = 0, parked = true;
  root.visible = false;
  root.scale.setScalar(0.001);
  return {
    root,
    ride(at, speed, turn, dt) {
      parked = false;
      steer += (turn - steer) * Math.min(1, dt * 8);
      root.position.set(at.x, at.y, at.z);
      root.rotation.set(0, at.yaw, -steer * 0.12);
      front.rotation.y = steer * 0.4;
      for (const w of wheels) w.rotation.x += (speed * dt) / WHEEL;
    },
    park() {
      if (parked) return;
      parked = true;
      /* One step to the side, on its stand. */
      const yaw = root.rotation.y;
      root.position.x += Math.cos(yaw) * 0.85;
      root.position.z -= Math.sin(yaw) * 0.85;
      root.rotation.z = 0.12;
      front.rotation.y = 0.5;
      steer = 0;
    },
    show(on, dt, still = false) {
      size = still ? Number(on) : size + ((on ? 1 : 0) - size) * Math.min(1, dt * 11);
      if (!on && size < 0.02) size = 0;
      root.visible = size > 0;
      root.scale.setScalar(Math.max(0.001, size));
    },
  };
}
