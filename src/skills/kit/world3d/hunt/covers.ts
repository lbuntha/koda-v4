import type { Group } from "three";
import type { Outdoor } from "../scenery";

type Three = typeof import("three");

/**
 * Things to hide in and behind, each built around the origin. They know
 * nothing about who hides there: a place stands them somewhere and says where
 * their edge is (a `Nook`).
 */
export function createCovers(three: Three, add: Outdoor["add"]) {
  const { BoxGeometry, ConeGeometry, CylinderGeometry, DoubleSide, LatheGeometry, SphereGeometry, TorusGeometry, Vector2 } = three;
  const group = () => new three.Group();

  return {
    /** A round clay pot with a wide mouth, 0.85 tall. */
    jar(color = "#b5654a"): Group {
      const g = group();
      const outline = [[0.22, 0], [0.37, 0.12], [0.48, 0.38], [0.44, 0.6], [0.36, 0.74], [0.39, 0.83], [0.42, 0.85], [0.36, 0.84], [0.33, 0.74]];
      add(g, new LatheGeometry(outline.map(([r, y]) => new Vector2(r, y)), 22), color);
      add(g, new TorusGeometry(0.47, 0.022, 6, 24), "#e9c3ac", 0, 0.42, 0).rotation.x = Math.PI / 2;
      return g;
    },
    /** An open barrel with two hoops, 0.85 tall. */
    barrel(): Group {
      const g = group();
      const outline = [[0.3, 0], [0.38, 0.2], [0.41, 0.42], [0.38, 0.66], [0.33, 0.85], [0.28, 0.85], [0.32, 0.66]];
      const staves = add(g, new LatheGeometry(outline.map(([r, y]) => new Vector2(r, y)), 14), "#a06a48");
      staves.material = new three.MeshStandardMaterial({ color: "#a06a48", roughness: 0.9, flatShading: true, side: DoubleSide });
      for (const y of [0.18, 0.66]) add(g, new TorusGeometry(0.385, 0.028, 6, 22), "#5c6672", 0, y, 0).rotation.x = Math.PI / 2;
      return g;
    },
    /** Fallen blocks, two rows, with moss. 1.1 wide, 0.67 tall. */
    blocks(colors: readonly string[]): Group {
      const g = group();
      [[-0.28, 0.17, 0.08], [0.24, 0.17, -0.06], [-0.08, 0.5, 0.05], [0.44, 0.5, -0.1]].forEach(([x, y, turn], i) => {
        add(g, new BoxGeometry(0.56, 0.34, 0.42), colors[i % colors.length], x, y, 0).rotation.y = turn;
      });
      add(g, new SphereGeometry(0.2, 8, 6), "#78b552", -0.3, 0.33, 0.05).scale.set(1.5, 0.35, 1);
      return g;
    },
    /** A hollow log lying along x, open at both ends. 1.5 long, 0.85 tall. */
    log(): Group {
      const g = group();
      const bark = add(g, new CylinderGeometry(0.4, 0.44, 1.5, 16, 1, true), "#7d5540", 0, 0.4, 0);
      bark.rotation.z = Math.PI / 2;
      bark.material = new three.MeshStandardMaterial({ color: "#7d5540", roughness: 0.95, side: DoubleSide });
      for (const s of [-1, 1]) add(g, new TorusGeometry(0.4, 0.05, 8, 20), "#c99a78", s * 0.75, 0.4, 0).rotation.y = Math.PI / 2;
      add(g, new SphereGeometry(0.36, 10, 6), "#74b552", -0.1, 0.72, 0).scale.set(1.5, 0.3, 0.9);
      return g;
    },
    /** A hollow stump, 0.62 tall. */
    stump(): Group {
      const g = group();
      const bark = add(g, new CylinderGeometry(0.42, 0.52, 0.62, 14, 1, true), "#8a5f46", 0, 0.31, 0);
      bark.material = new three.MeshStandardMaterial({ color: "#8a5f46", roughness: 0.95, side: DoubleSide });
      add(g, new TorusGeometry(0.4, 0.05, 8, 20), "#c99a78", 0, 0.62, 0).rotation.x = Math.PI / 2;
      return g;
    },
    /** A low, broad-leaved plant to hide behind. About 1.3 wide, 0.6 tall. */
    bush(): Group {
      const g = group();
      for (let i = 0; i < 15; i++) {
        const leaf = new SphereGeometry(0.2, 8, 6);
        leaf.scale(0.75, 1.5, 0.16);
        leaf.translate(0, 0.3, 0);
        const lean = (i - 7) * 0.19;
        const row = i % 3;
        add(g, leaf, ["#3f9a4c", "#5db055", "#2f8546"][row], Math.sin(lean) * 0.34, row * 0.05, 0.12 - row * 0.1).rotation.set(0.12 - row * 0.1, 0, -lean * 0.75);
      }
      return g;
    },
    /** A spiky fern, for the edges of a place. */
    fern(): Group {
      const g = group();
      for (let i = 0; i < 9; i++) {
        const frond = new ConeGeometry(0.09, 0.85, 5);
        frond.scale(1, 1, 0.25);
        frond.translate(0, 0.42, 0);
        add(g, frond, i % 2 ? "#3f9a4c" : "#63b552").rotation.set(0, (i / 9) * Math.PI * 2, 0.85 + (i % 3) * 0.12, "YXZ");
      }
      return g;
    },
    /** A stone post with a lotus-bud top, 1.45 tall. */
    lantern(colors: readonly string[]): Group {
      const g = group();
      add(g, new BoxGeometry(0.62, 0.3, 0.55), colors[3], 0, 0.15, 0);
      add(g, new BoxGeometry(0.5, 0.55, 0.42), colors[0], 0, 0.57, 0);
      add(g, new BoxGeometry(0.62, 0.12, 0.55), colors[2], 0, 0.9, 0);
      add(g, new SphereGeometry(0.2, 12, 8), colors[1], 0, 1.08, 0);
      add(g, new ConeGeometry(0.1, 0.24, 8), colors[2], 0, 1.33, 0);
      return g;
    },
  };
}
export type Covers = ReturnType<typeof createCovers>;
