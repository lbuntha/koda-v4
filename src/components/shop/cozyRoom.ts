import type { RoomTheme } from "../../lib/shop";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { PlaceContext } from "../../skills/kit/world3d/World3D";
import { createRoomKit } from "../../skills/kit/world3d/house/roomKit";
import { disposeTree } from "../../skills/kit/world3d/avatar/loadAvatar";

/** A fixed set behind the turntable. Only Koda rotates, so the walls never block the view. */
export function cozyRoom({ three, scene, camera, motion, motions }: PlaceContext, theme: RoomTheme = "cozy") {
  const forest = theme === "forest";
  const root = new three.Group();
  scene.add(root);
  const { add, group } = createRoomKit(three, root, motion, motions);
  const { CylinderGeometry, SphereGeometry, TorusGeometry } = three;
  camera.position.set(0, 1.52, 3.56);
  camera.lookAt(0, 1.01, 0);
  const sun = new three.DirectionalLight(0xffebd6, 2.1);
  sun.position.set(-3, 5, 4);
  const rim = new three.DirectionalLight(0xffd5a6, 1.5);
  rim.position.set(2, 3, -3);
  root.add(sun, rim, new three.HemisphereLight(0xfff9ff, 0xffdacd, 1.65));

  const box = (parent: typeof root, color: string, w: number, h: number, d: number, x: number, y: number, z: number, radius = .035) =>
    add(parent, new RoundedBoxGeometry(w, h, d, 2, radius), color, x, y, z);
  const cream = "#fff1d7";
  const oak = "#c77d51";
  const gold = "#ffbc61";
  const wall = group(0, 0, -1.55);
  box(wall, forest ? "#bfe6dc" : "#f1c4ac", 24, 8, .12, 0, 3.8, 0);
  box(wall, forest ? "#458675" : "#b79cd5", 24, .86, .16, 0, .3, .05);
  if (forest) {
    for (let i = -6; i <= 6; i++) {
      const x = i * .58;
      const height = 1.1 + .3 * Math.cos(i * 4);
      box(wall, oak, .09, height, .05, x, .76 + height / 2, .1);
      for (let j = 0; j < 3; j++) {
        const branches = add(wall, new three.ConeGeometry(.46 - j * .07, .78, 12),
          ["#609979", "#7ab98c", "#a8d68b"][j], x, height + .45 + j * .31, .15);
        branches.scale.z = .12;
      }
    }
  }
  for (const y of [.02, .74]) box(wall, cream, 24, .09, .08, 0, y, .16);
  for (let n = -10; n <= 10; n++) {
    box(wall, forest ? "#94cda3" : "#d1b5e2", .035, .65, .04, n * .36, .38, .14);
  }
  for (let n = 0; n < 10; n++)
    box(root, n % 2 ? "#ebae79" : "#f3c18b", 24, .1, .48, 0, -.15, -1.3 + n * .48, .007);

  // Use a single feathered texture for contact shadows instead of a shadow-map pass.
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const r = Math.hypot(i % size - 31.5, Math.floor(i / size) - 31.5) / 32;
    data.set([67, 30, 68, Math.round(160 * Math.max(0, 1 - r * r) ** 2)], i * 4);
  }
  const map = new three.DataTexture(data, size, size);
  map.magFilter = three.LinearFilter;
  map.needsUpdate = true;
  const shade = new three.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  function shadow(x: number, y: number, z: number, w: number, d: number) {
    const mesh = new three.Mesh(new three.PlaneGeometry(w, d), shade);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    root.add(mesh);
  }
  shadow(0, -.097, 0, 2.7, 2.35);
  add(root, new CylinderGeometry(.88, .91, .085, 64), "#a872bd", 0, -.057);
  add(root, new CylinderGeometry(.86, .88, .025, 64), "#f3ceef", 0, -.0125);
  add(root, new TorusGeometry(.786, .014, 6, 64), cream).rotation.x = Math.PI / 2;
  shadow(0, .004, .04, 1.28, .89);

  // Clothes rail with three hanging jackets, a drawer and brass pulls.
  const rack = group(-1.34, -.1, -.95);
  rack.rotation.y = .19;
  shadow(-1.34, -.097, -.89, 1.9, 1.1);
  box(rack, oak, 1.06, 2.02, .46, 0, 1.01, 0, .09);
  box(rack, "#91476a", .91, 1.42, .1, 0, 1.16, .2);
  box(rack, "#ffd397", 1.12, .11, .56, 0, 2.01, 0);
  box(rack, "#ffd397", .92, .31, .15, 0, .24, .22);
  box(rack, gold, .94, .035, .04, 0, 1.72, .3);
  for (const x of [-.23, .23]) add(rack, new SphereGeometry(.046, 12, 8), oak, x, .24, .32);
  ["#47b8b1", "#ffbc45", "#f77483"].forEach((color, i) => {
    const jacket = group((i - 1) * .28, 1.25, .34, rack);
    add(jacket, new TorusGeometry(.053, .012, 6, 16), gold, 0, .43, 0);
    jacket.rotation.y = -.55;
    box(jacket, color, .32, .69, .14, 0, -.005, 0, .07);
    for (const side of [-1, 1]) {
      box(jacket, color, .12, .49, .14, side * .18, .065, 0).rotation.z = side * .18;
      box(jacket, cream, .125, .07, .04, side * .056, .3, .07).rotation.z = side * .58;
    }
  });

  // A child can pick a category directly from the room. Give each prop a
  // separate group so a tap on a smaller display beats the furniture behind it.
  const hat = group(0, 2.07, .09, rack);
  add(hat, new SphereGeometry(.26, 24, 12, 0, 2 * Math.PI, 0, Math.PI / 2), "#4379d6").scale.y = .78;
  add(hat, new CylinderGeometry(.24, .24, .032, 24), "#3469c4", .07, .02, .14);
  add(hat, new SphereGeometry(.035, 10, 8), "#ff96af", 0, .21, 0);
  add(hat, new SphereGeometry(.05, 12, 8), cream, 0, .108, .225).scale.z = .4;
  const pants = group(0, .49, .32, rack);
  for (let i = 0; i < 3; i++) {
    const color = ["#414780", "#5577ad", "#84aae3"][i];
    box(pants, color, .62, .092, .27, i === 1 ? -.04 : .02, i * .093, 0);
    box(pants, "#ffdba4", .09, .053, .02, .16, i * .093, .14, .008);
  }

  // Vanity mirror and a potted plant.
  const vanity = group(1.27, -.1, -1.04);
  vanity.rotation.y = -.21;
  shadow(1.27, -.097, -.97, 1.8, 1.2);
  const mirror = group(0, 1.4, 0, vanity);
  mirror.scale.y = 1.39;
  add(mirror, new TorusGeometry(.43, .059, 10, 48), "#ed8a8a");
  add(mirror, new CylinderGeometry(.42, .42, .06, 48), "#96cfe3", 0, 0, 0, { rough: .15 }).rotation.x = Math.PI / 2;
  for (const x of [-.15, -.04]) box(mirror, "#d9f9ff", .047, .48, .01, x, .06, .035).rotation.z = -.56;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    add(mirror, new SphereGeometry(.032, 10, 8), cream, Math.cos(a) * .43, Math.sin(a) * .43, .055, { glow: "#ffcd77" });
  }
  box(vanity, cream, 1.08, .11, .52, 0, .68, .13);
  for (const x of [-.42, .42]) box(vanity, oak, .09, .67, .28, x, .33, .12);
  const glasses = group(0, .88, .38, vanity);
  for (const side of [-1, 1]) {
    add(glasses, new TorusGeometry(.132, .024, 8, 24), "#623777", .157 * side);
    add(glasses, new CylinderGeometry(.118, .118, .025, 24), "#ffb6b7", .157 * side).rotation.x = Math.PI / 2;
  }
  box(glasses, "#623777", .1, .05, .04, 0, .01, 0);
  const shoes = group(0, .12, .28, vanity);
  box(shoes, cream, .93, .085, .5, 0, 0, 0);
  for (const side of [-1, 1]) {
    const shoe = group(.185 * side, .11, .03, shoes);
    shoe.rotation.y = -.25;
    box(shoe, "#fff9e3", .31, .12, .46, 0, 0, .025, .05);
    box(shoe, "#ef6355", .305, .155, .455, 0, .096, .025, .07);
    box(shoe, "#e35455", .3, .21, .255, 0, .14, -.055, .07);
    for (const y of [.135, .194]) box(shoe, cream, .18, .029, .04, 0, y, y > .15 ? .084 : .24);
  }
  const plant = group(1.95, -.1, -.13);
  shadow(1.95, -.097, -.13, .78, .58);
  add(plant, new CylinderGeometry(.21, .14, .34, 24), "#e16a59", 0, .17);
  add(plant, new CylinderGeometry(.23, .23, .065, 24), "#ffac6b", 0, .32);
  for (let i = -2; i <= 2; i++) {
    const leaf = add(plant, new SphereGeometry(1, 12, 8), i % 2 ? "#338d69" : "#60b790", i * .09, .56 - .04 * Math.abs(i), i % 2 * .08);
    leaf.scale.set(.085, .275, .07);
    leaf.rotation.z = -i * .46;
  }
  const targets = new Map<string, import("three").Object3D>([
    ["hat", hat], ["pants", pants], ["shoes", shoes], ["glasses", glasses],
    ["companion", mirror], ["top", rack],
  ]);
  return { targets, dispose() {
    root.removeFromParent();
    map.dispose();
    disposeTree(root);
  } };
}
