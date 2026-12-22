import type { BufferGeometry, Group, Material, Mesh, Object3D } from "three";
import { buildMango } from "./mango";
import { stagedProp, type Contour } from "./stagedProp";

export interface GrowthModelKit {
  three: typeof import("three");
  motion?: boolean;
  add(parent: Object3D, geometry: BufferGeometry, color: string, x?: number, y?: number, z?: number): Mesh;
  mat(color: string, glow?: boolean): Material;
}

function levels({ three }: GrowthModelKit, root: Group) {
  return [1, 2, 3].map(stage => {
    const layer = new three.Group();
    layer.name = `stage-${stage}`;
    root.add(layer);
    return layer;
  });
}

function outlineColors({ mat }: GrowthModelKit) {
  return { next: mat("#f7faff", true), pending: mat("#37f0c3", true) };
}

/** A book-shaped plaque ties the planter to reading. Each stage adds a new part of the tree. */
export function buildMangoPlanter(kit: GrowthModelKit, root: Group) {
  const { three, add } = kit;
  const { BoxGeometry, CylinderGeometry, DodecahedronGeometry, SphereGeometry, TorusGeometry } = three;
  add(root, new CylinderGeometry(.66, .49, .53, 20), "#c85838", 0, .29);
  add(root, new CylinderGeometry(.62, .62, .04, 20), "#704326", 0, .57);
  const rim = add(root, new TorusGeometry(.64, .065, 8, 24), "#fa9e6a", 0, .56);
  rim.rotation.x = Math.PI / 2;
  const page = new BoxGeometry(.27, .24, .045);
  const line = new BoxGeometry(.15, .019, .012);
  for (const side of [-1, 1]) {
    const cover = new three.Group();
    cover.position.set(side * .142, .34, .64);
    cover.rotation.z = side * .16;
    root.add(cover);
    add(cover, new BoxGeometry(.31, .29, .04), "#195d73");
    add(cover, page, "#fff1d3", 0, .015, .033);
    for (const y of [-.035, .02, .075]) add(cover, line, "#d6a373", 0, y, .059);
  }

  const plant = new three.Group();
  plant.position.y = .59;
  root.add(plant);
  const shoot = new three.Group();
  const tree = new three.Group();
  const fruit = new three.Group();
  plant.add(shoot, tree);
  tree.add(fruit);

  add(shoot, new CylinderGeometry(.026, .043, .48, 8), "#639237", 0, .24);
  const blade = new SphereGeometry(1, 12, 8);
  for (const side of [-1, 1]) {
    const leaf = add(shoot, blade, side < 0 ? "#249f56" : "#71c63d", side * .17, .38 + side * .06, 0);
    leaf.scale.set(.2, .075, .09);
    leaf.rotation.z = side * .42;
  }

  add(tree, new CylinderGeometry(.09, .17, 1.65, 10), "#8b4b2b", 0, .825);
  const crown = new DodecahedronGeometry(1, 1);
  for (const side of [-1, 1]) {
    add(tree, new CylinderGeometry(.052, .1, .74, 8), "#8b4b2b", side * .26, 1.21).rotation.z = -side * .68;
    add(tree, crown, side < 0 ? "#14814b" : "#359638", side * .6, 1.63, 0).scale.set(.74, .61, .68);
  }
  add(tree, crown, "#7dbd39", -.08, 2.21, -.08).scale.set(.9, .74, .74);
  add(tree, crown, "#4aa83e", -.1, 1.82, .36).scale.set(.71, .52, .51);
  const newLeaves = add(tree, crown, "#65b543", .6, 2.19, .12);
  newLeaves.scale.set(.53, .54, .54);
  const mango = buildMango(three, .165);
  for (const [x, y, z] of [[-.73, 1.43, .57], [-.32, 1.43, .77], [.34, 1.54, .72], [.94, 1.55, .38], [.49, 2.1, .64]]) {
    const ripe = mango.clone();
    ripe.position.set(x, y, z);
    fruit.add(ripe);
  }

  const contour: Contour = [
    [-.14, 0], [-.17, 1], [-.95, 1.12], [-1.34, 1.55], [-1.19, 2.07], [-.72, 2.6],
    [0, 2.96], [.72, 2.6], [1.19, 2.07], [1.34, 1.55], [.95, 1.12], [.17, 1], [.14, 0],
  ];
  const sizes = [.43, .71, 1];
  const stages = sizes.map(scale => ({
    contour: contour.map(([x, y]): [number, number] => [x * scale, plant.position.y + y * scale]),
    z: scale * .51,
  }));
  return stagedProp(three, root, stages, outlineColors(kit), stage => {
    shoot.visible = stage === 0;
    tree.visible = stage > 0;
    tree.scale.setScalar(sizes[Math.max(0, stage - 1)]);
    newLeaves.visible = stage >= 2;
    fruit.visible = stage === stages.length;
  });
}

export function buildLotusBasin(kit: GrowthModelKit, root: Group) {
  const { three, add } = kit;
  const { CylinderGeometry, SphereGeometry, TorusGeometry } = three;
  add(root, new CylinderGeometry(.82, .61, .42, 24), "#188582", 0, .24);
  add(root, new CylinderGeometry(.76, .76, .045, 24), "#54cde6", 0, .46);
  add(root, new TorusGeometry(.78, .068, 8, 26), "#85dcc4", 0, .47).rotation.x = Math.PI / 2;
  const petalShape = new SphereGeometry(1, 12, 8);
  const padShape = new CylinderGeometry(1, 1, 1, 20, 1, false, .23, Math.PI * 2 - .46);
  for (const [x, z, radius, angle] of [[-.36, .3, .29, .8], [.35, .19, .25, -.65], [.07, -.31, .27, 2.8]]) {
    const pad = add(root, padShape, "#54ad43", x, .495, z);
    pad.scale.set(radius, .036, radius);
    pad.rotation.y = angle;
  }

  const stages = levels(kit, root).map((piece, i) => {
    const [x, y, z] = [[-.43, .93, .10], [.43, 1.18, -.03], [0, 1.53, -.20]][i];
    add(piece, new CylinderGeometry(.027, .041, y - .49, 8), "#308049", x, (y + .49) / 2, z);
    for (const [ring, count] of [[0, 7], [1, 5]]) {
      for (let p = 0; p < count; p++) {
        const a = p * Math.PI * 2 / count + ring * .3;
        const reach = ring ? .105 : .17;
        const petal = add(piece, petalShape, ring ? "#ffb1d4" : "#ee579b", x + Math.sin(a) * reach, y + ring * .08, z + Math.cos(a) * reach);
        petal.rotation.set(ring ? .52 : .95, a, 0, "YXZ");
        petal.scale.set(.09, ring ? .20 : .23, .065);
      }
    }
    add(piece, petalShape, "#ffb348", x, y + .13, z).scale.set(.10, .075, .10);
    const contour: Contour = [[x, .50], [x - .05, y - .10], [x - .32, y + .07], [x - .19, y + .25],
      [x, y + .32], [x + .19, y + .25], [x + .32, y + .07], [x + .05, y - .10]];
    return { piece, contour, z: z + .33 };
  });
  return stagedProp(three, root, stages, outlineColors(kit));
}

export function buildHarvestCart(kit: GrowthModelKit, root: Group) {
  const { three, add } = kit;
  const { BoxGeometry, CylinderGeometry, SphereGeometry } = three;
  const box = new BoxGeometry(1, 1, 1);
  const fruit = new SphereGeometry(1, 12, 8);
  add(root, box, "#994b2d", 0, .5).scale.set(1.59, .44, .86);
  for (const y of [.41, .60]) add(root, box, "#ecac63", 0, y, .44).scale.set(1.61, .12, .055);
  for (const x of [-.57, .57]) {
    add(root, box, "#3b8f86", x, .53, .48).scale.set(.10, .48, .07);
    add(root, new CylinderGeometry(.30, .30, .13, 16), "#47332e", x, .30, .51).rotation.x = Math.PI / 2;
    add(root, new CylinderGeometry(.21, .21, .04, 12), "#dc9558", x, .30, .59).rotation.x = Math.PI / 2;
    add(root, fruit, "#f9d68b", x, .30, .62).scale.set(.079, .079, .04);
  }
  const tray = add(root, box, "#6d9d61", 0, .742);
  tray.scale.set(1.6, .08, .9);

  const stages = levels(kit, root).map((piece, i) => {
    const x = [-.52, .52, 0][i];
    const y = i === 2 ? 1.035 : .98;
    add(piece, box, "#f5cd89", x, .81).scale.set(.45, .105, .75);
    const mango = i === 0 ? buildMango(three, .138) : null;
    for (const [dx, dz] of [[-.088, -.19], [.10, .018], [-.077, .19]]) {
      if (mango) {
        const ripe = mango.clone();
        ripe.position.set(x + dx, y, dz);
        ripe.rotation.z = -.42;
        piece.add(ripe);
      } else if (i === 1) {
        const dragon = x + dx;
        add(piece, fruit, "#ec467e", dragon, y, dz).scale.set(.117, .14, .117);
        for (const side of [-1, 1]) {
          const bract = add(piece, fruit, "#92c849", dragon + side * .075, y + .052, dz + .055);
          bract.scale.set(.037, .075, .022);
          bract.rotation.z = side * -.45;
        }
      } else {
        add(piece, fruit, "#539e50", x + dx, y, dz).scale.set(.128, .117, .124);
        add(piece, fruit, "#e6c482", x + dx, y + .105, dz).scale.set(.060, .018, .055);
      }
    }
    const contour: Contour = [[x - .24, .77], [x - .24, y], [x, y + .28], [x + .24, y], [x + .24, .77]];
    return { piece, contour, z: .42 };
  });
  return stagedProp(three, root, stages, outlineColors(kit));
}

export function buildWeatherStation(kit: GrowthModelKit, root: Group) {
  const { three, add } = kit;
  const { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } = three;
  const box = new BoxGeometry(1, 1, 1);
  const ball = new SphereGeometry(1, 12, 8);
  const blue = "#275680";
  const coral = "#f27156";
  add(root, box, blue, 0, .30).scale.set(1.38, .58, .91);
  add(root, box, "#b6e6ef", 0, .61).scale.set(1.53, .12, .98);
  add(root, box, "#174065", 0, .36, .467).scale.set(.55, .25, .037);
  for (const x of [-.15, 0, .15]) add(root, ball, x === .15 ? coral : "#77ddbb", x, .36, .5).scale.set(.036, .036, .022);

  const [solar, wind, dish] = levels(kit, root);
  add(solar, box, blue, -.34, .86).scale.set(.13, .42, .14);
  const panel = new three.Group();
  panel.position.set(-.34, 1.10, .10);
  panel.rotation.x = -.43;
  solar.add(panel);
  add(panel, box, "#b9edf3").scale.set(.84, .65, .085);
  for (const x of [-.25, 0, .25]) for (const y of [-.13, .13]) {
    add(panel, box, "#397fc2", x, y, .055).scale.set(.219, .223, .028);
  }

  add(wind, new CylinderGeometry(.04, .079, 1.29, 10), "#edf9ff", .39, 1.29);
  const rotor = new three.Group();
  rotor.name = "weather-rotor";
  rotor.position.set(.39, 1.94, .13);
  wind.add(rotor);
  for (let i = 0; i < 3; i++) {
    const blade = new three.Group();
    blade.rotation.z = i * Math.PI * 2 / 3;
    rotor.add(blade);
    add(blade, ball, "#e5faff", 0, .26).scale.set(.082, .30, .056);
    add(blade, ball, coral, 0, .48).scale.set(.05, .09, .05);
  }
  add(wind, ball, coral, .39, 1.94, .19).scale.setScalar(.11);

  add(dish, new CylinderGeometry(.038, .058, 1.16, 9), blue, -.43, 1.21, -.25);
  const aerial = new three.Group();
  aerial.position.set(-.43, 1.80, -.25);
  aerial.rotation.set(.69, 0, -.49);
  dish.add(aerial);
  const dishProfile = [[0, -.17], [.14, -.15], [.26, -.09], [.35, 0],
    [.32, 0], [.23, -.065], [.12, -.11], [0, -.133]];
  const reflector = new three.LatheGeometry(dishProfile.map(([r, y]) => new three.Vector2(r, y)), 20);
  add(aerial, reflector, coral);
  add(aerial, new TorusGeometry(.35, .027, 8, 24), "#ffb182").rotation.x = Math.PI / 2;
  add(aerial, new CylinderGeometry(.022, .028, .22, 8), "#d5e9ed", 0, .10);
  add(aerial, ball, "#ffd08e", 0, .23).scale.setScalar(.059);

  const display = stagedProp(three, root, [
    { piece: solar, contour: [[-.79, .74], [-.79, 1.45], [.1, 1.45], [.1, .74]], z: .43 },
    { piece: wind, contour: [[.39, .69], [.30, 1.78], [-.14, 1.68], [.26, 2.03],
      [.39, 2.53], [.52, 2.03], [.92, 1.68], [.48, 1.78]], z: .24 },
    { piece: dish, contour: [[-.43, 1.30], [-.50, 1.66], [-.79, 1.82],
      [-.66, 2.14], [-.15, 2.13], [-.18, 1.78], [-.36, 1.66]], z: .03 },
  ], outlineColors(kit));
  if (!kit.motion) return display;
  return {
    ...display,
    update(dt: number) {
      display.update(dt);
      if (wind.visible) rotor.rotation.z = (rotor.rotation.z + dt * .9) % (Math.PI * 2);
    },
  };
}
