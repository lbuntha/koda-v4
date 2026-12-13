import type { Group, Object3D } from "three";
import type { Outdoor } from "../scenery";
import type { Vec3 } from "../physics";

export interface SeesawSpec {
  /** From the middle to the middle of each box. */
  arm?: number;
  /** How high the plank rests. */
  height?: number;
  colors?: { plank?: string; stand?: string; left?: string; right?: string };
}

export interface Seesaw {
  root: Group;
  /** Turns about its middle: tip it with `{ move: "balance", angle: tipAngle(left, right) }`. */
  plank: Group;
  /**
   * One box on each end. Everything on a side rides in its box, so all of it
   * sits the same distance out and only how much there is can tip the plank.
   */
  left: Group;
  right: Group;
  /** The stands that hold the plank level until the child has answered. */
  holds: readonly Object3D[];
  /** Places inside a box (local to it) for `count` things, filled from the middle. */
  seats(count: number): Vec3[];
}

/** How far the plank tips. */
export const TIP = 0.18;

/** The angle for what is on each side: the side with more goes down, the same stays level. */
export const tipAngle = (left: number, right: number): number => (Math.sign(left - right) || 0) * TIP;

/** A playground seesaw, or a balance scale: two boxes on a plank that tips to the heavier side. */
export function buildSeesaw(three: typeof import("three"), add: Outdoor["add"], { arm = 2.45, height = 0.92, colors = {} }: SeesawSpec = {}): Seesaw {
  const { BoxGeometry, ConeGeometry, CylinderGeometry, Group } = three;
  const wood = colors.plank ?? "#b98a5c";
  const stand = colors.stand ?? "#7c5cf0";
  const root = new Group();
  add(root, new ConeGeometry(0.5, height, 4), stand, 0, height / 2 - 0.02, 0).rotation.y = Math.PI / 4;
  const pin = add(root, new CylinderGeometry(0.1, 0.1, 0.62, 12), "#5b3fd0", 0, height, 0);
  pin.rotation.x = Math.PI / 2;

  const plank = new Group();
  plank.position.y = height;
  root.add(plank);
  add(plank, new BoxGeometry(arm * 2 + 1.1, 0.1, 0.42), wood, 0, 0.05, 0);

  const WIDE = 1.74;
  const DEEP = 1.0;
  const box = (side: -1 | 1, color: string) => {
    const g = new Group();
    g.position.set(side * arm, 0.1, 0);
    add(g, new BoxGeometry(WIDE, 0.07, DEEP), color, 0, 0.035, 0);
    add(g, new BoxGeometry(WIDE, 0.2, 0.06), color, 0, 0.15, DEEP / 2);
    add(g, new BoxGeometry(WIDE, 0.3, 0.06), color, 0, 0.2, -DEEP / 2);
    for (const x of [-1, 1]) add(g, new BoxGeometry(0.06, 0.26, DEEP), color, (x * WIDE) / 2, 0.18, 0);
    plank.add(g);
    return g;
  };
  const left = box(-1, colors.left ?? "#e8809f");
  const right = box(1, colors.right ?? "#6db9e0");

  const holds = [-1, 1].map((x) => {
    const post = new Group();
    post.position.set(x * arm, 0, 0);
    add(post, new CylinderGeometry(0.12, 0.18, height, 8), "#8f7a6a", 0, height / 2, 0);
    root.add(post);
    return post;
  });

  return {
    root,
    plank,
    left,
    right,
    holds,
    seats(count) {
      const rows = count > 4 ? [Math.ceil(count / 2), Math.floor(count / 2)] : [count];
      return rows.flatMap((n, row) =>
        Array.from({ length: n }, (_, i) => ({ x: (i - (n - 1) / 2) * 0.41, y: 0.07, z: rows.length === 1 ? 0 : row === 0 ? -0.22 : 0.2 })),
      );
    },
  };
}
