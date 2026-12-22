import type { Object3D } from "three";
import { stagedProp, type Contour } from "../../skills/kit/world3d/props/stagedProp";
import { readingTree } from "./readingTree";
import type { CityKit } from "./cityKit";

type Builder = typeof readingTree;
type Display = "fruitCart" | "lotusGarden" | "weatherStation";

function display(art: Display): Builder {
  return (kit, building, width, depth) => growthProp(kit, building, art, width, depth);
}

export const growthArt: Record<string, { build: Builder; radius: number }> = {
  mangoTree: { build: readingTree, radius: .71 },
  fruitCart: { build: display("fruitCart"), radius: .87 },
  lotusGarden: { build: display("lotusGarden"), radius: .87 },
  weatherStation: { build: display("weatherStation"), radius: .87 },
};

function growthProp(kit: CityKit, building: Object3D, art: Display, width: number, depth: number) {
  const { group, add, three, mat } = kit;
  const { BoxGeometry, CylinderGeometry, SphereGeometry } = three;
  const root = group(-width / 2 + 1, 0, depth / 2 + .85, building);
  root.name = "growth-" + art;
  const layers = [1, 2, 3].map(i => {
    const layer = group(0, 0, 0, root);
    layer.name = "stage-" + i;
    return layer;
  });
  const [first, second, third] = layers;
  const sphere = new SphereGeometry(1, 10, 8);
  const box = new BoxGeometry(1, 1, 1);
  const wood = "#99512b";
  const leaf = "#308844";
  const coral = "#fc765e";
  const blue = "#24548a";
  const previews: Contour[] = [];

  if (art === "fruitCart") {
    // A produce cart under the market awning. Each harvest fills another tray.
    add(root, box, wood, 0, .52, 0).scale.set(1.65, .56, .91);
    for (const x of [-.58, .58]) {
      add(root, new CylinderGeometry(.31, .31, .12, 12), "#473125", x, .32, .48).rotation.x = Math.PI / 2;
      add(root, sphere, coral, x, .32, .56).scale.setScalar(.09);
    }
    const positions = [-.54, .54, 0];
    layers.forEach((layer, i) => {
      const x = positions[i];
      const y = i === 2 ? 1.31 : 1.13;
      add(layer, box, "#e19a55", x, .85, 0).scale.set(.5, .15, .86);
      for (const z of [-.2, .2]) {
        add(layer, sphere, [coral, "#ed4964", "#72b834"][i], x, y, z).scale.set(.24, y - .9, .22);
      }
      for (const side of [-1, 1]) {
        add(layer, sphere, leaf, x + side * .09, y * 2 - .89, .18).scale.set(.15, .06, .1);
      }
      previews.push([[x-.25,.88],[x-.24,y],[x,2*y-.8],[x+.24,y],[x+.25,.88]]);
    });
  } else if (art === "lotusGarden") {
    // Lotus garden in a glazed stone basin.
    add(root, new CylinderGeometry(.87, .65, .46, 16), "#167775", 0, .27);
    add(root, new CylinderGeometry(.8, .8, .04, 16), "#65d4eb", 0, .5);
    layers.forEach((layer, i) => {
      const x = [-.5, .5, 0][i];
      const h = [.97, 1.22, 1.64][i];
      add(layer, new CylinderGeometry(.035, .05, h - .5, 6), leaf, x, (h + .5) / 2);
      add(layer, sphere, "#7ac44a", x, .54, .22).scale.set(.32, .06, .32);
      for (let j = -2; j <= 2; j++) {
        const petal = add(layer, sphere, j % 2 ? "#f65395" : "#ffaac7", x + j * .095, h, .04 * Math.abs(j));
        petal.scale.set(.12, .28, .14);
        petal.rotation.z = -j * .48;
      }
      add(layer, sphere, coral, x, h - .04, .16).scale.setScalar(.105);
      previews.push([[x,.55],[x-.05,h-.17],[x-.38,h+.11],[x-.15,h+.08],[x,h+.33],
        [x+.15,h+.08],[x+.38,h+.11],[x+.05,h-.17]]);
    });
  } else {
    // A weather station with a solar panel, wind turbine and radio dish.
    add(root, box, blue, 0, .31, 0).scale.set(1.52, .6, .95);
    add(root, box, "#a9dbe7", 0, .64, 0).scale.set(1.65, .1, 1);
    add(first, box, blue, -.31, .93, 0).scale.set(.1, .5, .1);
    const panel = group(-.31, 1.18, .14, first);
    panel.rotation.x = -.5;
    add(panel, box, "#bceefa").scale.set(.96, .78, .08);
    for (const x of [-.22, .22]) for (const y of [-.17, .17]) {
      add(panel, box, "#325cb5", x, y, .05).scale.set(.4, .3, .05);
    }
    add(second, new CylinderGeometry(.05, .1, 1.46, 8), "#f7faff", .42, 1.42, 0);
    for (let i = 0; i < 3; i++) {
      const blade = group(.42, 2.15, .13, second);
      blade.rotation.z = i * 2 * Math.PI / 3;
      add(blade, sphere, "#ebfdff", 0, .32, 0).scale.set(.095, .37, .055);
    }
    add(second, sphere, coral, .42, 2.15, .2).scale.setScalar(.14);
    add(third, new CylinderGeometry(.04, .06, 1.4, 8), blue, -.48, 1.39, -.24);
    const dish = group(-.48, 2.1, -.24, third);
    dish.rotation.z = .55;
    add(dish, new CylinderGeometry(.42, .12, .24, 12), coral);
    add(dish, sphere, "#f54c44", 0, .24, 0).scale.setScalar(.12);
    previews.push([[-.8,.84],[-.8,1.56],[.17,1.56],[.17,.84]],
      [[.42,.7],[.31,1.9],[-.19,1.8],[.3,2.2],[.42,2.85],[.54,2.2],[1.03,1.8],[.53,1.9]],
      [[-.48,1.5],[-.57,1.95],[-.94,2],[-.62,2.45],[-.17,2.42],[-.38,2.03]]);
  }
  return stagedProp(three, root, previews.map((contour, i) => ({ contour, z: .52, piece: layers[i] })),
    { next: mat("#f7faff", true), pending: mat("#37f0c3", true) });
}
