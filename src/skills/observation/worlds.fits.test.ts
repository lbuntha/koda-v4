import { writeFileSync } from "node:fs";
import * as three from "three";
import { describe, expect, it } from "vitest";
import { buildThing } from "../kit/world3d/hunt/animals";
import { fitsIn, measurePeek, sizeIn, solidsOf, standIn } from "../kit/world3d/hunt/peek";
import { ALL_KINDS, createCovers, SETS, type SetId } from "../kit/world3d/hunt";
import { COVER_KINDS, COVERS, type CoverKind } from "./internal/worlds/covers";
import { WORLDS, type WorldId } from "./internal/worlds";
import skillJson from "./lessons.json";
import fits from "./internal/worlds/fits.json";

/*
 * Who may hide in which cover of the big places, and how far out each stands
 * once Koda is near: enough to compare, not all of it. After changing a find or a cover:
 *   UPDATE_FAIR=ball,fish npx vitest run src/skills/observation/worlds.fits.test.ts
 * (UPDATE_FAIR=all after changing a cover).
 */
const UPDATE = process.env.UPDATE_FAIR?.split(",");
const again = (kind: string) => Boolean(UPDATE && (UPDATE.includes("all") || UPDATE.includes(kind)));
const ENOUGH = [0.42, 0.8] as const;
const STEPS = [0.1, 0.16, 0.22, 0.28, 0.34, 0.4, 0.46, 0.52, 0.58, 0.64, 0.7, 0.76];

/** The known are checked where they stand; for those measured again every place is tried. */
function measure(cover: CoverKind, known: Record<string, number>): Record<string, number> {
  const scene = new three.Scene();
  const covers = createCovers(three, (parent, geometry, color, x = 0, y = 0, z = 0) => {
    const mesh = new three.Mesh(geometry, new three.MeshBasicMaterial({ color }));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  });
  const { size, turn = 0, room, edge, way } = COVERS[cover];
  const shape = { log: covers.log, stump: covers.stump, barrel: covers.barrel, jar: () => covers.jar(), bush: covers.bush, thicket: covers.bush, rocks: () => covers.blocks(["#fff"]), stones: () => covers.blocks(["#fff"]), crates: () => covers.blocks(["#fff"]) }[cover]();
  shape.scale.setScalar(size);
  shape.rotation.y = turn;
  scene.add(shape);
  const solids = solidsOf(three, scene);
  const camera = new three.PerspectiveCamera(43, 0.75, 0.1, 100);
  camera.position.set(0, 0.1 + Math.sin(0.3) * 4.5, 0.3 + Math.cos(0.3) * 4.5);
  camera.lookAt(0, 0.1, 0.3);
  camera.updateMatrixWorld(true);
  const out: Record<string, number> = {};
  for (const kind of ALL_KINDS) {
    if (!(kind in known) && !again(kind)) continue;
    const thing = buildThing(three, { kind });
    if (!fitsIn(sizeIn(three, thing, way), room)) continue;
    scene.add(thing);
    for (const show of again(kind) ? STEPS : [known[kind]]) {
      standIn(three, thing, { edge, way }, show);
      const { share, pokes } = measurePeek(three, camera, solids, thing, { edge, way });
      if (pokes || share < ENOUGH[0]) continue;
      if (share <= ENOUGH[1]) out[kind] = show;
      break;
    }
    scene.remove(thing);
  }
  return out;
}

const made: Record<string, Record<string, number>> = {};
describe.each(COVER_KINDS)("hiding in a %s", (cover) => {
  it("shows enough of everyone listed", () => {
    const known = (fits as unknown as Record<string, Record<string, number>>)[cover];
    // Boxes and fallen stones are the same shape as the rocks.
    const same = ["stones", "crates"].includes(cover) ? made.rocks : undefined;
    made[cover] = same ?? measure(cover, known ?? {});
    if (!UPDATE) expect(known).toEqual(made[cover]);
  });
});
it("hides each level's own things in its world", () => {
  for (const lesson of skillJson.lessons) {
    const setup = lesson.params.question as { world?: WorldId; things?: SetId[] };
    if (!setup.world) continue;
    for (const kind of SETS[setup.things![0]]) expect(WORLDS[setup.world].style.covers.some((cover) => kind in ((fits as unknown as Record<string, object>)[cover])), `${lesson.id} ${kind}`).toBe(true);
  }
});
it("gives everything at least two kinds of cover to hide", () => {
  if (UPDATE) writeFileSync("src/skills/observation/internal/worlds/fits.json", `${JSON.stringify(made, null, 2)}\n`);
  for (const kind of ALL_KINDS) expect(Object.values(made).filter((m) => kind in m).length, kind).toBeGreaterThanOrEqual(2);
});
