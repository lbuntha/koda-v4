import { writeFileSync } from "node:fs";
import * as three from "three";
import { describe, expect, it } from "vitest";
import { buildOutdoor } from "../kit/world3d/scenery";
import { createMotions } from "../kit/world3d/motion/motions";
import { buildAnimal } from "../kit/world3d/hunt/animals";
import { fitsIn, measurePeek, sizeIn, solidsOf, standIn } from "../kit/world3d/hunt/peek";
import { dealHunt, HUNT_FRAME, SHOW_RANGE, THING_KINDS, type FairPairs, type HuntSpec, type Show } from "../kit/world3d/hunt";
import { seededRandom } from "../kit/world3d/objects/gardenPractice";
import lessons from "./lessons.json";
import { FAIR, PLACE_IDS, PLACES, type PlaceId } from "./internal/places";

/*
 * Tries every animal in every nook from the real camera, on an upright phone
 * and on a wide screen (every wide screen shows the same height), and keeps
 * the pairs a child can fairly find on both. After changing a place or an animal:
 *   UPDATE_FAIR=1 npx vitest run src/skills/observation/places.fair.test.ts
 */
const SCREENS = [0.52, 1.9];
const STEPS = Array.from({ length: 15 }, (_, i) => Math.round((0.1 + i * 0.06) * 100) / 100);

function measurePlace(id: PlaceId): FairPairs {
  const scene = new three.Scene();
  const motions = createMotions(false);
  const world = buildOutdoor(three, scene, motions);
  const place = PLACES[id]({ three, scene, motion: false, motions }, world);
  // Koda, as a plain body: nobody may hide behind Koda.
  const koda = new three.Mesh(new three.BoxGeometry(1, 1.7, 0.5), new three.MeshBasicMaterial());
  koda.position.set(place.koda.x, 0.85, place.koda.z);
  world.root.add(koda);
  const solids = solidsOf(three, world.root);
  const cameras = SCREENS.map((aspect) => {
    const { at, look, fov } = place.camera;
    const half = Math.tan((fov * Math.PI) / 360) * (aspect >= HUNT_FRAME ? 1 : HUNT_FRAME / aspect);
    const camera = new three.PerspectiveCamera((Math.atan(half) * 360) / Math.PI, aspect, 0.1, 100);
    camera.position.set(at.x, at.y, at.z);
    camera.lookAt(look.x, look.y, look.z);
    camera.updateMatrixWorld(true);
    return camera;
  });
  const fair: Record<Show, Record<string, number>> = { easy: {}, hard: {} };
  for (const kind of THING_KINDS) for (const nook of place.nooks) {
    const animal = buildAnimal(three, { kind });
    if (!fitsIn(sizeIn(three, animal, nook.way), nook.room)) continue;
    world.root.add(animal);
    for (const show of STEPS) {
      standIn(three, animal, nook, show);
      const seen = cameras.map((camera) => measurePeek(three, camera, solids, animal, nook));
      if (seen.some((s) => s.pokes)) continue;
      const shares = seen.map((s) => s.share);
      for (const level of ["easy", "hard"] as const) {
        const [low, high] = SHOW_RANGE[level];
        const key = `${kind}@${nook.id}`;
        if (fair[level][key] === undefined && Math.min(...shares) >= low && Math.max(...shares) <= high) fair[level][key] = show;
      }
    }
    world.root.remove(animal);
  }
  return fair;
}

const measured = Object.fromEntries(PLACE_IDS.map((id) => [id, measurePlace(id)])) as Record<PlaceId, FairPairs>;
if (process.env.UPDATE_FAIR) writeFileSync("src/skills/observation/internal/places/fairPairs.json", `${JSON.stringify(measured, null, 2)}\n`);

const specs = lessons.lessons.filter((lesson) => lesson.activity === "observation/hidden-hunt").flatMap((lesson) => (lesson.params.question.steps as unknown as HuntSpec[]).map((spec) => [lesson.id, spec] as const));

describe.each(PLACE_IDS)("hiding in %s", (id) => {
  it("uses the pairs measured from the scene as it is now", () => {
    expect(process.env.UPDATE_FAIR ? measured[id] : FAIR[id]).toEqual(measured[id]);
  });

  it("deals every level 500 times, each friend in its own fair nook", () => {
    for (const [lesson, spec] of specs) {
      const hunts = new Set<string>();
      for (let seed = 1; seed <= 500; seed++) {
        const hunt = dealHunt(spec, measured[id], seededRandom(seed));
        expect(hunt, `${lesson} seed ${seed}`).toHaveLength(spec.find + (spec.decoys ?? 0));
        expect(new Set(hunt.map((h) => h.nook)).size).toBe(hunt.length);
        expect(hunt.filter((h) => h.wanted)).toHaveLength(spec.find);
        hunts.add(hunt.map((h) => `${h.thing.kind}${h.thing.tint ?? ""}@${h.nook}`).sort().join());
      }
      expect(hunts.size, `${lesson}: too few different hunts`).toBeGreaterThanOrEqual(12);
    }
  });
});
