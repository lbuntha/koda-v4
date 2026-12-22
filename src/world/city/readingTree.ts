import { stagedProp, type Contour } from "../../skills/kit/world3d/props/stagedProp";
import { buildMango } from "../../skills/kit/world3d/props/mango";
import type { Object3D } from "three";
import type { CityKit } from "./cityKit";

export function readingTree(kit: CityKit, library: Object3D, width: number, depth: number) {
  const { group, add, three, mat } = kit;
  const root = group(-width / 2 + 0.7, 0, depth / 2 + 0.83, library);
  root.name = "reading-tree";
  const { CylinderGeometry, BoxGeometry, DodecahedronGeometry } = three;
  // Terracotta planter and an open book on its front.
  add(root, new CylinderGeometry(.66,.49,.53,12), "#b54b32", 0,.29);
  add(root, new CylinderGeometry(.71,.71,.13,12), "#ee8654", 0,.56);
  add(root, new CylinderGeometry(.62,.62,.04,12), "#633724", 0,.63);
  for (const side of [-1,1]) {
    const book = group(.16*side,.34,.67,root);
    book.rotation.z = side*.17;
    add(book,new BoxGeometry(.34,.32,.05),"#244e75");
    add(book,new BoxGeometry(.29,.26,.05),"#f8f5ff",0,.02,.04);
  }
  const plant = group(0,.64,0,root);
  add(plant,new CylinderGeometry(.09,.19,1.8,9),"#86452b",0,.9);
  const leaves = new DodecahedronGeometry(1,1);
  const fruit = group(0,0,0,plant);
  for (const side of [-1,1]) {
    add(plant,new CylinderGeometry(.065,.11,1,8),"#86452b",side*.29,1.23).rotation.z = -side*.7;
    add(plant,leaves,side < 0 ? "#198451" : "#419535",side*.63,1.77,.04).scale.set(.82,.67,.78);
  }
  add(plant,leaves,"#79b935",-.08,2.34,-.04).scale.set(1,.83,.85);
  add(plant,leaves,"#52aa39",-.13,1.91,.47).scale.set(.79,.6,.65);
  const mango = buildMango(three, .16, { flesh: "#f27556", blush: "#db4161", leaf: "#176740", stem: "#86452b" });
  for (const [x,y,z] of [[-.96,1.53,.67],[-.47,1.46,.9],[.34,1.61,1],[.93,1.75,.76],[-.4,2.32,.93],[.48,2.4,.72]]) {
    const ripe = mango.clone();
    ripe.position.set(x,y,z);
    fruit.add(ripe);
  }
  const contour: Contour = [
    [-.14,0],[-.17,1.03],[-.85,1.08],[-1.42,1.52],[-1.36,2.11],[-.98,2.4],
    [-.73,2.98],[0,3.22],[.73,2.98],[.98,2.4],[1.36,2.11],[1.42,1.52],
    [.85,1.08],[.17,1.03],[.14,0],
  ];
  const sizes = [.28,.53,.83,1];
  const stages = sizes.slice(1).map(scale => ({
    contour: contour.map(([x, y]): [number, number] => [x * scale, .64 + y * scale]),
    z: scale * .38,
  }));
  return stagedProp(three, root, stages, { next: mat("#f7faff", true), pending: mat("#37f0c3", true) }, index => {
    plant.scale.setScalar(sizes[index]);
    fruit.visible = index === stages.length;
  });
}
