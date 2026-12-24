import { Group, Mesh, MeshStandardMaterial } from "three";
import { expect, it } from "vitest";
import { outfitFromItems } from "../../../../lib/wardrobe";
import { BAG } from "../activities/wearables";
import { dressModel } from "./accessories";

const model = (parts: string[]) => {
  const root = new Group();
  for (const name of ["Head", "Torso"]) { const g = new Group(); g.name = name; root.add(g); }
  for (const name of parts) { const m = new Mesh(undefined, new MeshStandardMaterial({ color: "#000000" })); m.name = name; root.children[0].add(m); }
  return root;
};
const shown = (root: Group, name: string) => root.getObjectByName(name)!.visible;

it("swaps a child's own hair for the hair from the Shop, and leaves the face", () => {
  const child = model(["Hair", "Face", "EarL", "BrowL", "PigtailL", "RibbonL", "Jasmine", "Freckle1_0"]);
  dressModel(child, outfitFromItems([{ kind: "hair", value: "#ff0000", style: "curls" }]));
  for (const gone of ["PigtailL", "RibbonL", "Jasmine"]) expect(shown(child, gone), gone).toBe(false);
  for (const kept of ["Hair", "Face", "EarL", "BrowL", "Freckle1_0"]) expect(shown(child, kept), kept).toBe(true);
  expect(((child.getObjectByName("Hair") as Mesh).material as MeshStandardMaterial).color.getHexString()).toBe("ff0000");
});

it("puts hair on an animal without hiding anything", () => {
  const fox = model(["Hood", "EarL", "EarLiningL"]);
  dressModel(fox, { hair: "#ff0000", hairStyle: "bob" });
  for (const kept of ["Hood", "EarL", "EarLiningL", "koda-hair"]) expect(shown(fox, kept), kept).toBe(true);
});

it("keeps tall hair under a cap, but not under a bow", () => {
  for (const [hatStyle, tall] of [["cap", false], ["bow", true]] as const) {
    const fox = model(["Hood"]);
    dressModel(fox, { hair: "#ff0000", hairStyle: "spikes", hat: "#0000ff", hatStyle });
    expect(shown(fox, "koda-hair-tall"), hatStyle).toBe(tall);
  }
});

it("wears a bag that can be put down, and nothing when none is worn", () => {
  const fox = model(["Hood"]);
  dressModel(fox, outfitFromItems([{ kind: "bag", value: "#00ff00", style: "satchel" }]));
  expect(fox.getObjectByName(BAG)!.children.length).toBeGreaterThan(2);
  const plain = model(["Hair", "PigtailL"]);
  dressModel(plain, {});
  expect(plain.getObjectByName("koda-hair")).toBeUndefined();
  expect(shown(plain, "PigtailL")).toBe(true);
});
