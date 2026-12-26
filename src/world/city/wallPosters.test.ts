import * as three from "three";
import { expect, it, vi } from "vitest";
import { createWallPosters, libraryPosterSpots, mallPosterSpots } from "./wallPosters";

vi.mock("../reading/covers", () => ({ coverImage: () => Promise.resolve(null) }));
const poster = (name: string) => ({ name, colour: "#0284c7", picture: "cat" });

it("hangs one picture for each category it has room for, and swaps them when the shelves change", async () => {
  const wall = new three.Group(), spots = libraryPosterSpots({ w: 13.4, h: 8.4, d: 6 });
  const posters = createWallPosters(three, wall, spots);
  posters.show([poster("Animals"), poster("Food")]);
  posters.show([poster("Science")]);
  await vi.waitFor(() => expect(posters.root.children).toHaveLength(1));
  /* The best place first: high on the front. */
  expect(posters.root.children[0].position.z).toBeGreaterThan(3);
  posters.show(Array.from({ length: 20 }, (_, i) => poster(`Kind ${i}`)));
  await vi.waitFor(() => expect(posters.root.children).toHaveLength(spots.length));
  posters.dispose();
  expect(wall.children).toHaveLength(0);
});

it("shows the mall's name and the real goods, lying flat on their posters", async () => {
  const wall = new three.Group(), size = { w: 18, h: 10.2, d: 7 }, spots = mallPosterSpots(size);
  const posters = createWallPosters(three, wall, spots);
  posters.show([
    { name: "Koda Mall", colour: "#6d28d9", sign: true },
    { name: "Hats", colour: "#2563eb", goods: { kind: "hat", value: "#ef4444", style: "cap" } },
    { name: "Scooters", colour: "#0f766e", goods: { kind: "ride", value: "#10b981" } },
  ]);
  await vi.waitFor(() => expect(posters.root.children).toHaveLength(3));
  const [sign, hat, scooter] = posters.root.children;
  expect(sign.position.x).toBe(0);
  for (const one of [hat, scooter]) {
    const piece = new three.Box3().setFromObject(one.children[2]);
    expect(piece.max.z).toBeLessThan(size.d / 2 + 0.55);
    expect(piece.max.x - piece.min.x).toBeLessThan(2.4);
  }
  /* A poster never hangs over the hall in the middle, or past the corner. */
  for (const spot of spots.filter((x) => !x.yaw && !x.tall)) {
    expect(Math.abs(spot.x) - spot.w / 2).toBeGreaterThan(3.2);
    expect(Math.abs(spot.x) + spot.w / 2).toBeLessThan(size.w / 2);
  }
  posters.dispose();
});
