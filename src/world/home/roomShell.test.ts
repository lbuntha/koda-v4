import * as three from "three";
import { expect, it } from "vitest";
import { createRoomKit } from "../../skills/kit/world3d/house/roomKit";
import { createMotions } from "../../skills/kit/world3d/motion/motions";
import { HOUSE_LOOK_IDS, HOUSE_LOOKS, PAINT_IDS, PAINTS } from "../house/looks";
import { HOME_PIECE_BY_ID } from "./homeFurniture";
import { buildRoomShell, matching, mix, type RoomDecor } from "./roomShell";

function shell(decor?: RoomDecor) {
  const root = new three.Group();
  const kit = createRoomKit(three, root, true, createMotions(true));
  const size = { floor: { left: -2.7, right: 2.7, back: -1, front: 4.6 }, height: 5, behind: 5.5, door: { z: 2.3, width: 1, height: 2 } };
  const made = buildRoomShell(kit, root, size, decor);
  /** Every colour drawn, the merged shapes' too. */
  const colours = new Set<string>();
  let shapes = 0, meshes = 0;
  root.traverse((o) => {
    const mesh = o as three.Mesh;
    if (!mesh.isMesh) return;
    meshes++;
    shapes += mesh.geometry.getAttribute("position").count;
    const paint = mesh.geometry.getAttribute("color");
    if (!paint) return void colours.add((mesh.material as three.MeshStandardMaterial).color.getHexString());
    for (let i = 0; i < paint.count; i += 3) colours.add(new three.Color(paint.getX(i), paint.getY(i), paint.getZ(i)).getHexString());
  });
  return { ...made, kit, colours, shapes, meshes, has: (c: string) => colours.has(c.slice(1)) };
}
const decor = (more: Partial<RoomDecor> = {}): RoomDecor => ({ look: "castle", room: "blue", rooms: 1, ...more });

it("keeps the lilac room for a child without a house", () => {
  const plain = shell();
  expect(plain.has("#e7defd")).toBe(true);
  expect(plain.dress(HOME_PIECE_BY_ID.get("bed")!)).toBe(HOME_PIECE_BY_ID.get("bed"));
});

it("wears every look and paint of the house", () => {
  for (const look of HOUSE_LOOK_IDS) for (const room of PAINT_IDS) {
    const made = shell(decor({ look, room, rooms: 6 }));
    expect(made.has(PAINTS[room].room), `${look} ${room} wall`).toBe(true);
    expect(made.has(HOUSE_LOOKS[look].floor), `${look} floor`).toBe(true);
    /* Merged for a phone: a handful of draws, not hundreds. */
    expect(made.meshes).toBeLessThan(110);
  }
});

it("gets fancier with every room built", () => {
  const sizes = [1, 2, 3, 4, 5, 6].map((rooms) => shell(decor({ rooms })).shapes);
  for (let i = 1; i < sizes.length; i++) expect(sizes[i], `${i + 1} rooms`).toBeGreaterThan(sizes[i - 1]);
});

it("recolours the starter furniture only, and keeps what it is", () => {
  const L = HOUSE_LOOKS.castle;
  const bed = HOME_PIECE_BY_ID.get("bed")!, khmer = HOME_PIECE_BY_ID.get("bed:khmer")!;
  const dressed = matching(bed, L);
  expect([dressed.id, dressed.role]).toEqual([bed.id, bed.role]);
  expect(matching(khmer, L)).toBe(khmer);
  const seen: string[] = [];
  dressed.build(shell().kit).root.traverse((o) => {
    if ((o as three.Mesh).isMesh) seen.push(((o as three.Mesh).material as three.MeshStandardMaterial).color.getHexString());
  });
  expect(seen).toContain(L.rug.slice(1));
  expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
});
