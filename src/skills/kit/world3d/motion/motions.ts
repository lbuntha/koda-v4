import type { Material, Mesh, Object3D } from "three";
import { addMotion, emptyOffset, resetOffset, type MotionRecipe } from "./recipes";

/** The pose a motion moves around: where the object was when the motion was added. */
interface Home {
  px: number;
  py: number;
  pz: number;
  rx: number;
  ry: number;
  rz: number;
  sx: number;
  sy: number;
  sz: number;
}

interface Glowing {
  material: Material & { emissiveIntensity?: number; opacity: number; transparent: boolean };
  base: number;
  channel: "emissive" | "opacity";
}

interface Entry {
  object: Object3D;
  recipes: MotionRecipe[];
  phase: number;
  home: Home;
  held: number;
  glow: Glowing[] | null;
}

export interface Motions {
  /** Start a motion on `object` around where it stands now. Several motions on one object add up. */
  add(object: Object3D, recipe: MotionRecipe, options?: { phase?: number }): void;
  /** Stop all motions on `object` and put it back home (or, with `keepPose`, leave it where it is). */
  remove(object: Object3D, keepPose?: boolean): void;
  /**
   * Pause `object`'s motions while something else (a reaction, a script)
   * moves it. Holds count: each hold needs its release. On the last release
   * the object's current pose becomes its new home.
   */
  hold(object: Object3D): () => void;
  /** Make where `object` stands now its home (after it was moved by hand). */
  rehome(object: Object3D): void;
  /** Advance every motion by `dt` seconds. World3D calls this each frame. */
  update(dt: number): void;
  /** How many objects are moving (for tests and the dev overlay). */
  readonly size: number;
  dispose(): void;
}

const GLOWS = new Set(["twinkle", "flicker"]);

const readHome = (o: Object3D): Home => ({
  px: o.position.x,
  py: o.position.y,
  pz: o.position.z,
  rx: o.rotation.x,
  ry: o.rotation.y,
  rz: o.rotation.z,
  sx: o.scale.x,
  sy: o.scale.y,
  sz: o.scale.z,
});

const putHome = (o: Object3D, h: Home) => {
  o.position.set(h.px, h.py, h.pz);
  o.rotation.set(h.rx, h.ry, h.rz);
  o.scale.set(h.sx, h.sy, h.sz);
};

/**
 * Give glowing objects their own materials (shared ones would make every star
 * twinkle together), and remember each material's built brightness.
 */
function ownGlow(object: Object3D): Glowing[] {
  const out: Glowing[] = [];
  object.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const own = (m: Material) => {
      const copy = m.clone() as Glowing["material"];
      if (typeof copy.emissiveIntensity === "number" && (copy as { emissive?: { getHex(): number } }).emissive?.getHex()) {
        out.push({ material: copy, base: copy.emissiveIntensity, channel: "emissive" });
      } else {
        copy.transparent = true;
        out.push({ material: copy, base: copy.opacity, channel: "opacity" });
      }
      return copy;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(own) : own(mesh.material);
  });
  return out;
}

/**
 * The always-on motions of a scene. Under reduced motion nothing moves:
 * objects stay at home, and nothing in a lesson depends on a motion.
 */
export function createMotions(motion: boolean): Motions {
  const entries = new Map<Object3D, Entry>();
  const offset = emptyOffset();
  let clock = 0;

  /** The home that makes the motion, right now, put the object exactly where it stands: no jump on resume. */
  const homeFromHere = (e: Entry) => {
    const o = e.object;
    resetOffset(offset);
    for (const recipe of e.recipes) addMotion(offset, recipe, clock, e.phase, { x: e.home.px, z: e.home.pz });
    if (!motion) resetOffset(offset);
    e.home = {
      px: o.position.x - offset.x,
      py: o.position.y - offset.y,
      pz: o.position.z - offset.z,
      rx: o.rotation.x - offset.rx,
      ry: offset.yaw === null ? o.rotation.y - offset.ry : e.home.ry,
      rz: o.rotation.z - offset.rz,
      sx: o.scale.x / offset.sx,
      sy: o.scale.y / offset.sy,
      sz: o.scale.z / offset.sz,
    };
  };

  const apply = (e: Entry) => {
    const h = e.home;
    resetOffset(offset);
    for (const recipe of e.recipes) addMotion(offset, recipe, clock, e.phase, { x: h.px, z: h.pz });
    const o = e.object;
    o.position.set(h.px + offset.x, h.py + offset.y, h.pz + offset.z);
    o.rotation.set(h.rx + offset.rx, offset.yaw ?? h.ry + offset.ry, h.rz + offset.rz);
    o.scale.set(h.sx * offset.sx, h.sy * offset.sy, h.sz * offset.sz);
    if (e.glow) {
      for (const g of e.glow) {
        if (g.channel === "emissive") g.material.emissiveIntensity = g.base * offset.glow;
        else g.material.opacity = Math.min(1, g.base * offset.glow);
      }
    }
  };

  return {
    add(object, recipe, options) {
      let e = entries.get(object);
      if (!e) {
        e = { object, recipes: [], phase: options?.phase ?? Math.random() * Math.PI * 2, home: readHome(object), held: 0, glow: null };
        entries.set(object, e);
      }
      e.recipes.push(recipe);
      if (GLOWS.has(recipe.motion) && !e.glow) e.glow = ownGlow(object);
    },
    remove(object, keepPose = false) {
      const e = entries.get(object);
      if (!e) return;
      if (!keepPose) putHome(object, e.home);
      for (const g of e.glow ?? []) {
        if (g.channel === "emissive") g.material.emissiveIntensity = g.base;
        else g.material.opacity = g.base;
      }
      entries.delete(object);
    },
    hold(object) {
      const e = entries.get(object);
      if (!e) return () => {};
      e.held += 1;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        e.held -= 1;
        if (e.held === 0) homeFromHere(e);
      };
    },
    rehome(object) {
      const e = entries.get(object);
      if (e) homeFromHere(e);
    },
    update(dt) {
      if (!motion) return;
      clock += dt;
      for (const e of entries.values()) if (e.held === 0) apply(e);
    },
    get size() {
      return entries.size;
    },
    dispose() {
      for (const e of entries.values()) for (const g of e.glow ?? []) g.material.dispose();
      entries.clear();
    },
  };
}
