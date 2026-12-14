import type { Object3D } from "three";
import type { Slot } from "./furniture";

/**
 * The glowing places on the floor while a child arranges a room: one soft
 * patch with a bright edge per slot, breathing gently. Only the places shown
 * can be tapped (`slot:<id>`).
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

export function createSlotMarks(three: typeof import("three"), parent: Object3D, slots: readonly Slot[], motion: boolean): SlotMarks {
  /* Drawn over everything: a place with a piece in it (a swap) still glows through that piece. */
  const fill = new three.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.22, depthWrite: false, depthTest: false });
  const edge = new three.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false });
  const geometries: import("three").BufferGeometry[] = [];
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
      fill.opacity = 0.16 + 0.16 * k;
      edge.opacity = 0.6 + 0.35 * k;
    },
    dispose() {
      for (const g of marks.values()) g.removeFromParent();
      for (const geo of geometries) geo.dispose();
      fill.dispose();
      edge.dispose();
    },
  };
}
