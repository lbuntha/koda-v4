import type { Color, Material, Mesh, Object3D } from "three";

export type Contour = [number, number][];
export interface PropStage {
  /** Closed silhouette in the prop's local XY plane. */
  contour: Contour;
  z: number;
  /** Pieces stay visible after their stage unlocks. */
  piece?: Object3D;
}

/** Reusable for an expanding model, a collection of pieces, or both.
 * One instanced outline per stage, at most one visible. No frame loop. */
export function stagedProp(
  three: typeof import("three"), root: Object3D, stages: readonly PropStage[],
  colors: { next: Material; pending: Material }, resize?: (stage: number) => void,
) {
  const dot = new three.SphereGeometry(.038, 6, 5);
  const outlines = stages.map(({ contour, z }) => {
    const path = new three.CatmullRomCurve3(contour.map(([x,y]) => new three.Vector3(x,y,z)), true);
    const count = Math.ceil(path.getLength() / .15);
    const dots = new three.InstancedMesh(dot, colors.next, count);
    dots.name = "next-stage";
    for (let i = 0; i < count; i++) {
      dots.setMatrixAt(i, new three.Matrix4().setPosition(path.getPointAt(i / count)));
    }
    root.add(dots);
    return dots;
  });
  function show(stage: number, pending: boolean) {
    const index = Math.max(0, Math.min(stages.length, Math.trunc(stage)));
    resize?.(index);
    stages.forEach(({ piece }, i) => {
      if (piece) piece.visible = i < index;
      outlines[i].visible = i === index;
      outlines[i].material = pending ? colors.pending : colors.next;
    });
  }
  show(0, false);

  /* SC13-06: a place nobody has learned at for a while looks thirsty: it
     droops a little and its colours fade. It never loses a stage. Learning
     there again perks it up with one small bounce. */
  const grey = new three.Color("#9ca3af");
  let tinted: { mesh: Mesh; base: Color }[] | null = null;
  let dry = 0, target = 0, bounce = 0;
  function paint() {
    const lift = 1 + .1 * Math.sin(Math.PI * bounce);
    root.scale.set(1 + .04 * dry, (1 - .12 * dry) * lift, 1 + .04 * dry);
    root.rotation.z = -.07 * dry;
    if (!tinted && dry > 0) {
      tinted = [];
      root.traverse(o => {
        const mesh = o as Mesh;
        if (!mesh.isMesh || o.name === "next-stage") return;
        const own = (mesh.material as Material & { color?: Color }).clone() as Material & { color?: Color };
        if (!own.color) return;
        mesh.material = own;
        tinted!.push({ mesh, base: own.color.clone() });
      });
    }
    for (const { mesh, base } of tinted ?? []) {
      (mesh.material as Material & { color: Color }).color.copy(base).lerp(grey, .55 * dry);
    }
  }
  /** Thirsty on or off. `animate` false (reduced motion) jumps straight there. */
  function thirst(on: boolean, animate: boolean) {
    const next = on ? 1 : 0;
    if (next === target && (animate || dry === next)) return;
    if (!on && target === 1 && animate) bounce = 1;
    target = next;
    if (!animate) { dry = target; bounce = 0; paint(); }
  }
  /** Call every frame; cheap when nothing is changing. */
  function update(dt: number) {
    if (dry === target && bounce === 0) return;
    const step = Math.min(Math.abs(target - dry), dt * 2.5);
    dry += Math.sign(target - dry) * step;
    bounce = Math.max(0, bounce - dt * 1.6);
    paint();
  }
  return { show, thirst, update, base: root.getWorldPosition(new three.Vector3()), count: stages.length };
}
