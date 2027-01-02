import * as three from "three";
import { describe, expect, it } from "vitest";
import type { KodaAvatarHandle } from "../kit/world3d/avatar/loadAvatar";
import { createMotions } from "../kit/world3d/motion/motions";
import { createReactions } from "../kit/world3d/motion/reactions";
import { buildOutdoor } from "../kit/world3d/scenery";
import { dealHunt, huntPlace, thingKey, type Hidden, type HuntSpec } from "../kit/world3d/hunt";
import type { PlaceContext } from "../kit/world3d/World3D";
import { seededRandom } from "../kit/world3d/objects/gardenPractice";
import { FAIR, PLACE_IDS, PLACES, type PlaceId } from "./internal/places";

/*
 * Plays whole hunts frame by frame and watches every body: nobody may run or
 * jump through a friend, through Koda, or through the pots and logs.
 */
const FRIEND = 0.27;
const KODA = { r: 0.27, tall: 1.5 };
const DT = 1 / 30;

async function play(id: PlaceId, hunt: Hidden[]): Promise<string[]> {
  const scene = new three.Scene();
  const motions = createMotions(true);
  const reactions = createReactions(three, motions, true);
  const koda = new three.Group();
  const place = huntPlace(
    PLACES[id],
    hunt,
  )({ three, scene, camera: new three.PerspectiveCamera(), motion: true, motions, reactions, avatar: { root: koda, setPose() {} } as unknown as KodaAvatarHandle } as unknown as PlaceContext);
  const bodies = hunt.map((h) => ({ name: thingKey(h.thing), nook: h.nook, node: scene.getObjectByName(thingKey(h.thing))! }));
  const { solids } = PLACES[id]({ three, scene: new three.Scene(), motion: false, motions: createMotions(false) }, buildOutdoor(three, new three.Scene(), createMotions(false)));
  const bumps = new Set<string>();
  const until = async (work: Promise<unknown>, leaving = false) => {
    let over = false;
    void work.then(() => (over = true));
    for (let frame = 0; !over && frame < 1200; frame++) {
      motions.update(DT);
      reactions.update(DT);
      place.update?.(DT, { zoom: 1, target: { x: 0, y: 0, z: 0 } } as never);
      for (let i = 0; i < 6; i++) await Promise.resolve();
      bodies.forEach((a, i) => {
        const p = a.node.position;
        for (const b of bodies.slice(i + 1)) {
          const q = b.node.position;
          if (Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < FRIEND * 2) bumps.add(`${a.name} and ${b.name}`);
        }
        if (Math.hypot(p.x - koda.position.x, p.z - koda.position.z) < FRIEND + KODA.r && p.y < KODA.tall) bumps.add(`Koda and ${a.name} (${a.nook})`);
        if (leaving && p.z > 1.9 && solids.some((s) => Math.hypot(p.x - s.x, p.z - s.z) < s.r + FRIEND - 0.1)) bumps.add(`${a.name} and a cover`);
        const start = a.node.userData.start as three.Vector3 | undefined;
        if (!leaving && start && p.y < 0.6 && solids.some((s) => Math.hypot(start.x - s.x, start.z - s.z) > 0.9 && Math.hypot(p.x - s.x, p.z - s.z) < ("r" in s ? s.r : 0))) bumps.add(`${a.name} (${a.nook}) and a cover`);
      });
    }
    expect(over, "the scene never finished").toBe(true);
  };
  await until(place.hide(), true);
  for (const { node } of bodies) node.userData.start = node.position.clone();
  await until(Promise.all(hunt.filter((h) => h.wanted).map((h) => place.find(h.nook))));
  await until(place.cheer());
  place.dispose?.();
  return [...bumps];
}

describe.each(PLACE_IDS)("moving about in %s", (id) => {
  it.each([
    { find: 3, show: "easy" },
    { find: 4, show: "easy" },
    { find: 2, decoys: 2, show: "easy" },
  ] satisfies HuntSpec[])("nobody runs through anybody: $find to find", async (spec) => {
    const bumps: string[] = [];
    for (let seed = 1; seed <= 40; seed++) {
      const hunt = dealHunt(spec, FAIR[id], seededRandom(seed * 7919));
      for (const bump of await play(id, hunt)) bumps.push(`${bump} in ${hunt.map((h) => `${h.thing.kind}@${h.nook}`).join()}`);
    }
    expect(bumps).toEqual([]);
    // Forty hunts played through: slow on a busy computer.
  }, 90_000);
});
