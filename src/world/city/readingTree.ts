import type { Object3D } from "three";
import type { CityKit } from "./cityKit";

export function readingTree(kit: CityKit, library: Object3D, width: number, depth: number) {
  const { group, add, three, mat } = kit;
  const root = group(-width / 2 + 0.7, 0, depth / 2 + 0.83, library);
  root.name = "reading-tree";
  const { CylinderGeometry, SphereGeometry, BoxGeometry, DodecahedronGeometry } = three;
  // Terracotta planter and an open book on its front.
  add(root, new CylinderGeometry(.66,.49,.53,12), "#b54b32", 0,.29);
  add(root, new CylinderGeometry(.71,.71,.13,12), "#ee8654", 0,.56);
  add(root, new CylinderGeometry(.62,.62,.04,12), "#633724", 0,.63);
  for (const side of [-1,1]) {
    const book = group(.16*side,.34,.67,root);
    book.rotation.z = side*.17;
    add(book,new BoxGeometry(.34,.32,.05),"#244e75");
    add(book,new BoxGeometry(.29,.26,.05),"#fff2be",0,.02,.04);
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
  const mango = new SphereGeometry(.14,10,8);
  for (const [x,y,z] of [[-.96,1.53,.67],[-.47,1.46,.9],[.34,1.61,1],[.93,1.75,.76],[-.4,2.32,.93],[.48,2.4,.72]]) {
    add(fruit,mango,"#ffad19",x,y,z).scale.set(1,1.55,.92);
    add(fruit,leaves,"#176740",x+.09,y+.21,z).scale.set(.15,.05,.08);
  }
  const dots = new three.InstancedMesh(new SphereGeometry(.038,6,5),mat("#ffdd72",true),32);
  root.add(dots);
  const sizes = [.28,.53,.83,1];
  function show(stage: number, pending: boolean) {
    const index = Math.min(3, Math.max(0, stage));
    plant.scale.setScalar(sizes[index]);
    fruit.visible = index === 3;
    dots.visible = index < 3;
    if (!dots.visible) return;
    const next = sizes[index+1];
    dots.material = mat(pending ? "#ffcf38" : "#fffde3", true);
    for (let i=0; i<dots.count; i++) {
      const a = i*Math.PI*2/dots.count;
      dots.setMatrixAt(i,new three.Matrix4().makeTranslation(1.5*next*Math.cos(a),.64+next*(2.1+1.16*Math.sin(a)),next*.34));
    }
    dots.instanceMatrix.needsUpdate = true;
    dots.computeBoundingSphere();
  }
  show(0,false);
  return { show, base: root.getWorldPosition(new three.Vector3()) };
}
