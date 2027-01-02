import * as three from "three";
import { describe, expect, it } from "vitest";
import { pushOut } from "../kit/world3d/avatar/solids";
import { besideSpot, createWays, KODA_RADIUS, mapRound, tilesRound } from "../kit/world3d/explore";
import { buildThing } from "../kit/world3d/hunt/animals";
import { measurePeek, solidsOf, standIn } from "../kit/world3d/hunt/peek";
import { createMotions } from "../kit/world3d/motion/motions";
import { seededRandom } from "../kit/world3d/objects/gardenPractice";
import { PreferencesAPI } from "../../lib/preferences";
import type { AnyKind } from "../kit/world3d/hunt";
import { buildSearch } from "./activities/BigExplore";
import { to } from "./internal/i18n";
import { landOf, WORLD_IDS, WORLDS } from "./internal/worlds";

/** Some lands, looked at from the start and from far away: the same rules hold everywhere. */
const PLACES = [1, 2, 3].flatMap((seed) => [{ seed, at: { x: 0, z: 2.6 } }, { seed, at: { x: seed * 161, z: -420 * seed } }]);

describe.each(WORLD_IDS)("the endless %s", (id) => {
  it("is the same land when Koda walks back, and another land on another visit", () => {
    const names = (seed: number) => JSON.stringify(tilesRound(landOf(id, seed), { x: 300, z: -700 }).map((t) => [t.zone, t.spots]));
    expect(names(5)).toBe(names(5));
    expect(names(5)).not.toBe(names(6));
  });

  it("has a way to every hiding place and every sight, wherever Koda is", () => {
    for (const { seed, at } of PLACES) {
      const land = landOf(id, seed);
      expect(pushOut(land.start, KODA_RADIUS, mapRound(land, land.start).solids).hit).toBe(false);
      const map = mapRound(land, at);
      const ways = createWays(map.solids, map.area, KODA_RADIUS);
      for (const spot of map.spots) {
        const by = besideSpot(spot, at, map);
        expect(pushOut(by, KODA_RADIUS, map.solids, map.area).hit, spot.id).toBe(false);
        const end = ways.route(at, by).at(-1)!;
        expect(Math.hypot(end.x - by.x, end.z - by.z), `${seed} ${spot.id}`).toBeLessThan(0.5);
      }
      for (const zone of map.zones) {
        const end = ways.route(at, zone).at(-1)!;
        expect(Math.hypot(end.x - zone.x, end.z - zone.z), `${seed} ${zone.id}`).toBeLessThan(1.5);
      }
    }
  });

  it("keeps friends in sight: nothing tall in front, and enough shows to compare", () => {
    const low: string[] = [];
    for (const { seed, at } of PLACES.slice(0, 3)) {
      const land = landOf(id, seed);
      const scene = new three.Scene();
      const root = new three.Group();
      const ctx = { three, scene, motion: false, motions: createMotions(false) };
      const world = WORLDS[id].scenery(ctx, { root, add }, land);
      for (const tile of tilesRound(land, at).slice(0, 4)) {
        const group = new three.Group();
        scene.add(group);
        const built = world.lay(tile, ctx, { root: group, add });
        expect([...built.covers.keys()].sort()).toEqual(tile.spots.map((s) => s.id).sort());
        for (const tree of built.tall) for (const spot of tile.spots) {
          const ahead = tree.z - spot.z;
          expect(ahead > 0 && ahead < 4.5 && Math.abs(tree.x - spot.x) < 1, `${seed} ${spot.id} behind ${tree.x}, ${tree.z}`).toBe(false);
        }
        const all = solidsOf(three, group);
        for (const spot of tile.spots) {
          const solids = all.filter(({ box }) => box.distanceToPoint(new three.Vector3(spot.x, 0.5, spot.z)) < 3);
          const camera = new three.PerspectiveCamera(43, 0.75, 0.1, 100);
          camera.position.set(spot.x, 0.1 + Math.sin(0.3) * 4.5, spot.z + 0.3 + Math.cos(0.3) * 4.5);
          camera.lookAt(spot.x, 0.1, spot.z + 0.3);
          camera.updateMatrixWorld(true);
          // Who fits is measured cover by cover in worlds.fits.test.ts; here one of them, in its place.
          const [kind, show] = Object.entries(spot.fits)[0];
          const thing = buildThing(three, { kind: kind as AnyKind });
          scene.add(thing);
          standIn(three, thing, spot, show);
          const { share } = measurePeek(three, camera, solids, thing, spot);
          if (share < 0.38) low.push(`${seed} ${kind}@${spot.cover} ${share.toFixed(2)}`);
          scene.remove(thing);
        }
      }
    }
    expect(low).toEqual([]);
  });

  it("always has somebody to find near, also after the child walked far away", () => {
    for (const { seed, at } of PLACES) {
      const map = mapRound(landOf(id, seed), at);
      const trip = { at, visits: new Map(), recent: new Set<string>(), found: new Set<AnyKind>() };
      const first = buildSearch({ steps: [{ clue: "picture", decoys: 2, timed: true }] }, map, 1, 0, trip, seededRandom(seed));
      const spot = map.spots.find((s) => s.id === first.goal.nook)!;
      expect(Math.hypot(spot.x - at.x, spot.z - at.z)).toBeLessThan(17);
      expect(first.seconds).toBeGreaterThan(15);
      expect(buildSearch({}, map, 1, 0, trip, seededRandom(seed), first.goal.thing).goal.thing).toEqual(first.goal.thing);
    }
  });

  it("names every sight and hiding place in Khmer", () => {
    PreferencesAPI.update({ language: "km" });
    for (const name of Object.keys(WORLDS[id].style.marks)) expect(to(`worlds.${id}.zones.${name}`)).toMatch(/[ក-៿]/);
    for (const cover of WORLDS[id].style.covers) expect(to(`nooks.${cover}`)).toMatch(/[ក-៿]/);
    PreferencesAPI.update({ language: null });
  });
});

function add(parent: three.Object3D, geometry: three.BufferGeometry, color: string, x = 0, y = 0, z = 0) {
  const mesh = new three.Mesh(geometry, new three.MeshStandardMaterial({ color }));
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
