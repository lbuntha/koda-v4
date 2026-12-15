import type { Object3D } from "three";
import type { Slot } from "./furniture";

/**
 * The glowing places on the floor while a child arranges a room: one soft
 * patch with a bright edge per slot, breathing gently, and a big round marker
 * with an arrow bobbing over it, so a thumb has something to hit from across
 * the room. Only the places shown can be tapped (`slot:<id>`), marker included.
 */
export interface SlotMarks {
  /** Show these slots (none: hide them all). */
  show(ids: readonly string[]): void;
  /** The shown marks, by pick id `slot:<id>`. */
  pickables(): ReadonlyMap<string, Object3D>;
  update(dt: number): void;
  dispose(): void;
}

const COLOR = "#8b5cf6";
/** How high the marker floats over its place (over a wall shelf, a bed). */
const FLOAT = 1.15;

export function createSlotMarks(three: typeof import("three"), parent: Object3D, slots: readonly Slot[], motion: boolean): SlotMarks {
  /* Drawn over everything: a place with a piece in it (a swap) still glows through that piece. */
  const geometries: import("three").BufferGeometry[] = [];
  const fill = new three.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.22, depthWrite: false, depthTest: false });
  const edge = new three.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false });
  const ball = new three.MeshBasicMaterial({ color: "#7c3aed", depthWrite: false, depthTest: false });
  const shine = new three.MeshBasicMaterial({ color: "#ffffff", depthWrite: false, depthTest: false });
  const markerGeo = new three.SphereGeometry(0.17, 20, 14);
  const arrowGeo = new three.ConeGeometry(0.08, 0.14, 16);
  geometries.push(markerGeo, arrowGeo);
  const floaters: Object3D[] = [];
  const marks = new Map<string, Object3D>();
  for (const slot of slots) {
    const g = new three.Group();
    g.name = `slot:${slot.id}`;
    g.position.set(slot.at.x, 0.03, slot.at.z);
    g.rotation.y = slot.mark.yaw ?? 0;
    const { w, d } = slot.mark;
    const plane = new three.PlaneGeometry(w, d);
    geometries.push(plane);
    const patch = new three.Mesh(plane, fill);
    patch.rotation.x = -Math.PI / 2;
    g.add(patch);
    const t = 0.05;
    for (const [x, z, bw, bd] of [[0, -d / 2, w, t], [0, d / 2, w, t], [-w / 2, 0, t, d], [w / 2, 0, t, d]] as const) {
      const bar = new three.BoxGeometry(bw, 0.012, bd);
      geometries.push(bar);
      const m = new three.Mesh(bar, edge);
      m.position.set(x, 0.006, z);
      g.add(m);
    }
    /* The marker: a violet ball with a white arrow under it, pointing down at the place. */
    const floater = new three.Group();
    floater.position.y = FLOAT;
    floater.rotation.y = -(slot.mark.yaw ?? 0);
    floater.add(new three.Mesh(markerGeo, ball));
    const arrow = new three.Mesh(arrowGeo, shine);
    arrow.rotation.x = Math.PI;
    arrow.position.y = -0.26;
    floater.add(arrow);
    g.add(floater);
    floaters.push(floater);
    g.traverse((o) => void (o.renderOrder = 10));
    g.visible = false;
    parent.add(g);
    marks.set(g.name, g);
  }
  const shown = new Map<string, Object3D>();
  let clock = 0;
  return {
    show(ids) {
      shown.clear();
      for (const [name, g] of marks) {
        g.visible = ids.includes(name.slice("slot:".length));
        if (g.visible) shown.set(name, g);
      }
    },
    pickables: () => shown,
    update(dt) {
      if (!motion || shown.size === 0) return;
      clock += dt;
      const k = 0.5 + 0.5 * Math.sin(clock * 3.2);
      fill.opacity = 0.2 + 0.18 * k;
      edge.opacity = 0.65 + 0.3 * k;
      for (const f of floaters) f.position.y = FLOAT + 0.08 * k;
    },
    dispose() {
      for (const g of marks.values()) g.removeFromParent();
      for (const geo of geometries) geo.dispose();
      fill.dispose();
      edge.dispose();
      ball.dispose();
      shine.dispose();
    },
  };
}
