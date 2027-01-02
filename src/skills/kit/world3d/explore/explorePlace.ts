import type { Mesh, MeshStandardMaterial, Object3D } from "three";
import type { PlaceBuilder } from "../World3D";
import type { Vec3 } from "../physics";
import { hopSeconds } from "../motion/reactions";
import type { TalkingPlace } from "../round/usePlaceRound";
import { createActor } from "../avatar/actor";
import { driveAvatar } from "../avatar/drive";
import { pushOut } from "../avatar/solids";
import { disposeTree } from "../avatar/loadAvatar";
import { createDust } from "../effects/dust";
import { glassSpot } from "../effects/glassSpeech";
import { createLeaves } from "../effects/leaves";
import type { MotionRecipe } from "../motion/recipes";
import { addClouds, type Outdoor } from "../scenery";
import type { ObjectSounds } from "../sound/objectSounds";
import type { WorldSoundId } from "../sound/worldSounds";
import { GLASS_PRIMARY } from "../ui/glass";
import { buildThing } from "../hunt/animals";
import { mergeStill } from "../hunt/merge";
import { standIn } from "../hunt/peek";
import { soundOf } from "../hunt/soundOf";
import { isAlive, thingKey, type Hidden } from "../hunt/types";
import { createCompass, type Help } from "./brain";
import { mapRound, movedOn, tilesRound } from "./land";
import type { ExploreLand, ExploreMap, ExploreWorld, Flat, Spot, TileScene } from "./types";
import { createWays } from "./ways";

export interface ExploreHandle extends TalkingPlace {
  /** New friends hide; those already found keep walking with Koda. */
  deal(hunt: readonly Hidden[]): void;
  /** Whether the child may walk now. Koda's help waits too. */
  play(on: boolean): void;
  /** Koda walks beside a hiding place. */
  visit(spot: string): void;
  /** Koda walks to a part of the place. */
  goTo(zone: string): void;
  /** Koda steps aside and the view comes close, to compare. Resolves when it is there. */
  look(spot: string): Promise<void>;
  /** Back to walking. */
  leave(): void;
  /** The right friend: it hops out and walks with Koda from now on. */
  find(spot: string): Promise<void>;
  /** Somebody else: it shakes its head. */
  refuse(spot: string): Promise<void>;
  cheer(): Promise<void>;
  /** The sound somebody makes, to listen to. */
  call(thing: Hidden["thing"]): void;
  /** The child asks Koda for help. */
  help(): void;
  where(): Flat;
  /** The land round Koda now. */
  land(): ExploreMap;
}

export interface ExploreEvents {
  /** Koda is beside this hiding place (empty ones too), or beside none. */
  near(spot: string | null): void;
  zone(id: string, name?: string): void;
  /** Koda walked on: this is the land round him now. */
  moved(map: ExploreMap): void;
  /** The child walked so far that the friend to find is left behind: somebody must hide near again. */
  lost(): void;
  help(level: Exclude<Help, 0>): void;
}

export const KODA_RADIUS = 0.3;
/** Koda this near a hiding place: whoever is there peeks out. */
const NEAR = 2.2;
const LEFT = 2.8;
const WALK = 3.4;
/** From afar a friend shows this share of what it shows when Koda is near. */
const SHY = 0.45;
const PEEK_SECONDS = 0.45;
/** Friends walking behind Koda: how far apart. */
const TRAIL = { gap: 0.95, step: 0.12 };
const EYE = 1;
const CAMERA = { y: 3.3, z: 7.4, fov: 43 };
/** To compare, the view comes this much closer. */
const CLOSE = 1.75;
const WAITING: MotionRecipe = { motion: "sway", amount: 0.07, speed: 2.2 };
const THING = "thing:";
export const CHECK = "check:";
/** The hiding place a tapped id belongs to. */
export const spotOf = (id: string): string => id.replace(THING, "").replace(CHECK, "");

/** Where Koda stands to look at a hiding place: in front and to one side, so nothing is covered. */
export function besideSpot(spot: Spot, from: Flat, map: ExploreMap): Flat {
  let best: Flat = { x: spot.x, z: spot.z + 1.6 };
  let least = Infinity;
  for (const dx of [-1.35, 1.35, -1.6, 1.6, -1.1, 1.1]) for (const dz of [0.9, 1.2, 0.6, 1.5]) {
    const at = { x: spot.x + dx, z: spot.z + dz };
    if (pushOut(at, KODA_RADIUS + 0.06, map.solids, map.area).hit) continue;
    const cost = Math.hypot(at.x - from.x, at.z - from.z) + Math.abs(Math.abs(dx) - 1.35) * 2 + Math.abs(dz - 0.9);
    if (cost < least) [best, least] = [at, cost];
  }
  return best;
}

interface Friend {
  node: Object3D;
  kind: Hidden["thing"]["kind"];
  spot: Spot;
  shy: Vec3;
  bold: Vec3;
  /** 0 shy … 1 bold, and where it is going. */
  out: number;
  want: number;
}

/** Turns a land without an end, its scenery and dealt friends into a place to walk and search. Every world shares this. */
export function explorePlace(land: ExploreLand, world: ExploreWorld, options: { check: string; helpAfter: number; events: ExploreEvents; sounds?: Pick<ObjectSounds, "play" | "update" | "stop"> }): PlaceBuilder<ExploreHandle> {
  return (ctx) => {
    const { three, scene, camera, motion, avatar, motions, reactions, view, host } = ctx;
    const { events, sounds } = options;
    /* The land round Koda now; `enter` changes them together as Koda walks on. */
    let middle: Flat = land.start;
    let map = mapRound(land, middle);
    let spots = new Map(map.spots.map((spot) => [spot.id, spot]));
    let ways = createWays(map.solids, map.area, KODA_RADIUS);

    /* Sky, a sun that goes with Koda so shadows stay sharp, and clouds. */
    const root = new three.Group();
    scene.add(root);
    root.add(new three.HemisphereLight("#eaf7ff", "#6a8f4e", 1.25));
    const sun = new three.DirectionalLight("#fff3df", 2.1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 34 });
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.03;
    root.add(sun, sun.target);
    const paints = new Map<string, MeshStandardMaterial>();
    const add: Outdoor["add"] = (parent, geometry, color, x = 0, y = 0, z = 0) => {
      let paint = paints.get(color);
      if (!paint) paints.set(color, (paint = new three.MeshStandardMaterial({ color, roughness: 0.82, flatShading: true })));
      const mesh = new three.Mesh(geometry, paint);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    /* What goes along with Koda: the ground, the far view, the clouds. */
    const far = new three.Group();
    root.add(far);
    addClouds(three, far, motions, add, [[-9, 8, -24], [2, 9.5, -27], [12, 7.5, -25]], [-20, 20]);
    const scenery = world(ctx, { root, add }, land);

    /* The tiles round Koda. On each, everything still is joined into a few meshes; what moves, fades or can be tapped stays itself. */
    interface Fade { node: Object3D; x: number; z: number; paint: MeshStandardMaterial[]; now: number }
    interface Laid { group: InstanceType<typeof three.Group>; moving: Set<Object3D>; scene: TileScene; fades: Fade[] }
    const laid = new Map<string, Laid>();
    const covers = new Map<string, Object3D>();
    let waiting = tilesRound(land, middle);
    const lay = (tile: (typeof waiting)[number]) => {
      const group = new three.Group();
      root.add(group);
      const moving = new Set<Object3D>();
      const noted: typeof motions = Object.assign(Object.create(motions) as typeof motions, {
        add: (...[object, ...rest]: Parameters<typeof motions.add>) => {
          moving.add(object);
          motions.add(object, ...rest);
        },
      });
      const built = scenery.lay(tile, { ...ctx, motions: noted }, { root: group, add });
      const keep = new Set<Object3D>([...moving, ...built.covers.values(), ...built.tall.map(({ node }) => node)]);
      mergeStill(three, group, keep);
      for (const object of keep) mergeStill(three, object, keep);
      for (const [id, cover] of built.covers) covers.set(id, cover);
      const fades = built.tall.map((tree): Fade => {
        const paint: MeshStandardMaterial[] = [];
        tree.node.traverse((node) => {
          const material = (node as Mesh).material as MeshStandardMaterial | undefined;
          if (!material) return;
          const own = material.clone();
          (node as Mesh).material = own;
          paint.push(own);
        });
        return { ...tree, paint, now: 1 };
      });
      laid.set(tile.id, { group, moving, scene: built, fades });
    };
    const lift = (id: string) => {
      const { group, moving, scene: built } = laid.get(id)!;
      for (const object of moving) motions.remove(object, true);
      for (const cover of built.covers.keys()) covers.delete(cover);
      root.remove(group);
      // The paints are shared with the tiles that stay; only the shapes go.
      group.traverse((node) => {
        const { geometry, material } = node as Mesh<import("three").BufferGeometry, MeshStandardMaterial>;
        geometry?.dispose();
        if (material?.vertexColors) material.dispose();
      });
      laid.delete(id);
    };
    waiting.forEach(lay);
    waiting = [];

    root.add(avatar.root);
    const koda = createActor({ x: map.start.x, y: 0, z: map.start.z }, 0);
    const standOn = () => koda.solids(map.solids, { radius: KODA_RADIUS - 0.04, area: map.area });
    standOn();
    const dust = createDust(three, root);
    const leaves = createLeaves(three, root, motion);
    const sparkles = createDust(three, root, "#f3e8ff");

    let gone = false;
    let playing = false;
    /** Counts walks: a newer one ends what the older one was for. */
    let trip = 0;
    /** The place being compared, while the view is close. */
    let closeTo: string | null = null;
    let nearTo: string | null = null;
    let zone = "";
    let goal: string | undefined;
    let compass = createCompass(options.helpAfter);
    const hidden = new Map<string, Friend>();
    const looked = new Set<string>();

    /* Friends already found walk behind Koda, along the way Koda came. */
    const followers: { node: Object3D; joined: boolean; hop: number }[] = [];
    const crumbs: Flat[] = [{ ...map.start }];
    const crumb = (i: number): Flat => crumbs[Math.max(0, crumbs.length - 1 - Math.round(((i + 1) * TRAIL.gap) / TRAIL.step))];

    const hear = (id: WorldSoundId, at: Flat = koda.pose()) => void sounds?.play(id, at);
    const eyeOn = ({ x, z }: Flat): Vec3 => ({ x, y: EYE, z });
    const walking = () => koda.pose().speed > 0.05;

    /** Resolves true once Koda is there and nothing else was asked meanwhile. */
    const walk = async (to: Flat): Promise<boolean> => {
      const mine = ++trip;
      koda.restFacing(null);
      const route = ways.route(koda.pose(), to);
      if (motion) await koda.walkPath(route, WALK);
      else {
        const end = route[route.length - 1];
        const from = route[route.length - 2] ?? koda.pose();
        koda.place(end, Math.atan2(end.x - from.x, end.z - from.z));
        for (let i = 0; i < 40; i++) crumbs.push({ x: end.x + (from.x - end.x) * (1 - i / 40) * 0.5, z: end.z + (from.z - end.z) * (1 - i / 40) * 0.5 });
        view.flyTo(eyeOn(end), 1, undefined, { now: true });
      }
      return mine === trip && !gone;
    };
    const visit = async (spot: Spot): Promise<boolean> => {
      const there = await walk(besideSpot(spot, koda.pose(), map));
      if (there) await koda.lookAt({ x: spot.x, y: 0, z: spot.z });
      return there && !gone;
    };

    const rustle = (id: string) => {
      const cover = covers.get(id);
      const spot = spots.get(id);
      if (!cover || !spot || reactions.busy(cover)) return;
      hear("rustle", spot);
      leaves.fall({ x: spot.x, y: 0.9, z: spot.z }, 0.35, 6);
      void reactions.react(cover, { move: "wiggle" });
    };
    const drop = (friend: Friend) => {
      motions.remove(friend.node, true);
      root.remove(friend.node);
      disposeTree(friend.node);
    };
    const settle = (friend: Friend, id: number) => motions.add(friend.node, WAITING, { phase: id * 1.7 });

    /* The "Check" button hangs over the hiding place, in glass, and follows it on the screen. */
    const check = host ? document.createElement("button") : undefined;
    if (check && host) {
      check.type = "button";
      check.className = `${GLASS_PRIMARY} koda-thought`;
      check.style.cssText = "position:absolute;left:0;top:0;z-index:6;min-height:56px;padding:0 28px;font-size:20px;font-weight:900;display:none";
      check.textContent = options.check;
      check.onclick = () => nearTo && ctx.pick?.(CHECK + nearTo);
      host.appendChild(check);
    }
    const ndc = new three.Vector3();
    const showCheck = () => {
      if (!check || !host) return;
      const on = Boolean(playing && !closeTo && nearTo && hidden.has(nearTo));
      if (on !== (check.style.display !== "none")) check.style.display = on ? "" : "none";
      if (!on) return;
      const { x, z } = spots.get(nearTo!)!;
      ndc.set(x, 1.55, z).project(camera);
      const size = { w: check.offsetWidth, h: check.offsetHeight };
      const at = glassSpot({ w: host.clientWidth, h: host.clientHeight }, size, ndc);
      check.style.left = `${Math.round(at.x - size.w / 2)}px`;
      check.style.top = `${Math.round(at.y - size.h)}px`;
    };

    /** Comes near, or goes away: whoever hides there looks out, or ducks. */
    const notice = () => {
      const { x, z } = koda.pose();
      let next: string | null = null;
      let least = Infinity;
      for (const spot of spots.values()) {
        const d = Math.hypot(spot.x - x, spot.z - z) - (spot.id === nearTo ? LEFT - NEAR : 0);
        if (d < NEAR && d < least) [next, least] = [spot.id, d];
      }
      if (next === nearTo) return;
      const before = nearTo && hidden.get(nearTo);
      if (before) before.want = 0;
      nearTo = next;
      if (next) {
        rustle(next);
        const friend = hidden.get(next);
        if (friend) {
          friend.want = 1;
          hear(soundOf(friend.kind), friend.spot);
        }
        if (!looked.has(next)) compass.looked();
        looked.add(next);
      }
      events.near(next);
    };

    const helpOut = (level: Exclude<Help, 0>) => {
      const spot = goal ? spots.get(goal) : undefined;
      const friend = goal ? hidden.get(goal) : undefined;
      if (!spot || !friend) return;
      events.help(level);
      hear(soundOf(friend.kind));
      rustle(spot.id);
      if (level === 3) return void visit(spot);
      const route = ways.route(koda.pose(), besideSpot(spot, koda.pose(), map));
      if (level === 2) {
        /* About half the way, stopping on the route itself. */
        const pose = koda.pose();
        let left = route.reduce<{ d: number; p: Flat }>(({ d, p }, q) => ({ d: d + Math.hypot(q.x - p.x, q.z - p.z), p: q }), { d: 0, p: pose }).d * 0.55;
        let from: Flat = pose;
        for (const to of route) {
          const d = Math.hypot(to.x - from.x, to.z - from.z);
          if (d >= left) return void walk({ x: from.x + ((to.x - from.x) * left) / d, z: from.z + ((to.z - from.z) * left) / d });
          left -= d;
          from = to;
        }
        return;
      }
      const mine = ++trip;
      void koda.lookAt(route[0]).then(async () => {
        if (gone || mine !== trip) return;
        koda.point(true);
        await pause(1.4);
        koda.point(false);
      });
    };

    /** Waiting on the scene's own clock, so a paused scene waits too. */
    const waits = new Set<{ left: number; done(): void }>();
    const pause = (seconds: number) => new Promise<void>((done) => void waits.add({ left: motion ? seconds : 0, done }));

    camera.fov = CAMERA.fov;
    camera.position.set(map.start.x, CAMERA.y, map.start.z + CAMERA.z);
    camera.lookAt(map.start.x, EYE, map.start.z);
    camera.updateProjectionMatrix();

    const bounds = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
    const roam = () => Object.assign(bounds, { minX: map.area.left, maxX: map.area.right, minZ: map.area.back, maxZ: map.area.front });
    roam();
    /** Koda has walked on: new land ahead, one tile a frame so nothing stutters, and the land behind goes. */
    const enter = (at: Flat) => {
      middle = at;
      const tiles = tilesRound(land, middle);
      map = mapRound(land, middle, tiles);
      spots = new Map(map.spots.map((spot) => [spot.id, spot]));
      ways = createWays(map.solids, map.area, KODA_RADIUS);
      ambience = tune();
      standOn();
      roam();
      const kept = new Set(tiles.map((t) => t.id));
      for (const id of [...laid.keys()]) if (!kept.has(id)) lift(id);
      waiting = tiles.filter((t) => !laid.has(t.id));
      for (const [id, friend] of hidden) {
        if (spots.has(id)) continue;
        drop(friend);
        hidden.delete(id);
        if (nearTo === id) nearTo = null;
      }
      events.moved(map);
      if (goal && !hidden.has(goal)) {
        goal = undefined;
        events.lost();
      }
    };

    /* Trees between the child and Koda, or the hiding place Koda is at, turn to glass. */
    const before = (tree: Flat, at: Flat) => {
      const [dx, dz] = [camera.position.x - at.x, camera.position.z - at.z];
      const t = ((tree.x - at.x) * dx + (tree.z - at.z) * dz) / (dx * dx + dz * dz || 1);
      return t > -0.02 && t < 1.2 && Math.hypot(tree.x - at.x - dx * t, tree.z - at.z - dz * t) < 2.3;
    };
    const seeThrough = (dt: number) => {
      const at = koda.pose();
      const spot = closeTo ? spots.get(closeTo) : undefined;
      for (const { fades } of laid.values()) for (const tree of fades) {
        // Right at the eye a tree fills the screen: nearly gone there.
        const want = Math.hypot(tree.x - camera.position.x, tree.z - camera.position.z) < 4.8 ? 0.05 : before(tree, at) || (spot && before(tree, spot)) ? 0.14 : 1;
        if (tree.now === want) continue;
        const step = motion ? dt * 4 : 1;
        tree.now = want > tree.now ? Math.min(want, tree.now + step) : Math.max(want, tree.now - step);
        for (const paint of tree.paint) {
          paint.transparent = tree.now < 1;
          paint.opacity = tree.now;
          paint.depthWrite = tree.now === 1;
        }
      }
    };

    const walkBehind = (dt: number) => {
      const { x, z, speed } = koda.pose();
      const last = crumbs[crumbs.length - 1];
      if (Math.hypot(x - last.x, z - last.z) >= TRAIL.step) crumbs.push({ x, z });
      if (crumbs.length > 400) crumbs.splice(0, 200);
      followers.forEach((friend, i) => {
        if (!friend.joined) return;
        const { node } = friend;
        const to = crumb(i);
        const [dx, dz] = [to.x - node.position.x, to.z - node.position.z];
        const far = Math.hypot(dx, dz);
        const moving = far > 0.05 && (speed > 0.05 || far > 0.3);
        if (moving) {
          const step = motion ? Math.min(far, dt * Math.max(WALK, far * 3)) : far;
          node.position.x += (dx / far) * step;
          node.position.z += (dz / far) * step;
          const turn = Math.atan2(dx, dz) - node.rotation.y;
          node.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 9);
        }
        friend.hop = moving || friend.hop % Math.PI > 0.3 ? friend.hop + dt * 9 : 0;
        node.position.y = motion ? Math.abs(Math.sin(friend.hop)) * 0.17 : 0;
      });
    };

    const tune = () => map.sounds.map((sound, i) => ({ ...sound, left: 1 + i * 0.7 }));
    let ambience = tune();
    let tease = 4;
    let measure = 0;
    return {
      frame: 0.72,
      orbit: {
        target: eyeOn(map.start), yawLimit: 0.6, minPitch: 0.12, maxPitch: 0.75, zoom: { min: 0.7, max: CLOSE },
        bounds,
      },
      follow: () => (motion && !closeTo && walking() ? eyeOn(koda.pose()) : null),
      pickables() {
        const ids = new Map<string, Object3D>();
        if (!playing || closeTo) return ids;
        for (const [id, cover] of covers) ids.set(id, cover);
        for (const [id, { node }] of hidden) ids.set(THING + id, node);
        return ids;
      },
      // A friend is small beside what hides it: a tap near it means the friend.
      backdrops: () => new Set(covers.keys()),
      tapGround(at) {
        if (!playing || closeTo) return false;
        // A tap far away still means "that way": as far as the land is laid.
        const { left, right, back, front } = map.area;
        void walk({ x: Math.min(right, Math.max(left, at.x)), z: Math.min(front, Math.max(back, at.z)) });
        return true;
      },
      tapKoda() {
        if (!walking()) koda.jump();
        return true;
      },
      deal(hunt) {
        hidden.forEach(drop);
        hidden.clear();
        looked.clear();
        goal = undefined;
        hunt.forEach(({ thing, nook, show, wanted }, i) => {
          const spot = spots.get(nook);
          if (!spot) return;
          const node = buildThing(three, thing);
          node.name = thingKey(thing);
          root.add(node);
          standIn(three, node, spot, show * SHY);
          const shy = { x: node.position.x, y: node.position.y, z: node.position.z };
          standIn(three, node, spot, show);
          const bold = { x: node.position.x, y: node.position.y, z: node.position.z };
          node.position.set(shy.x, shy.y, shy.z);
          mergeStill(three, node);
          const friend: Friend = { node, kind: thing.kind, spot, shy, bold, out: 0, want: 0 };
          hidden.set(nook, friend);
          settle(friend, i);
          if (wanted) goal = nook;
        });
        compass = createCompass(options.helpAfter);
        // Someone may have come to hide right beside Koda.
        nearTo = null;
      },
      play(on) {
        playing = on;
        if (!on) koda.point(false);
      },
      visit(id) {
        const spot = spots.get(id);
        if (spot && playing && !closeTo) void visit(spot);
      },
      goTo(id) {
        const to = map.zones.find((z) => z.id === id);
        if (to && playing && !closeTo) void walk(to);
      },
      async look(id) {
        const spot = spots.get(id);
        const friend = hidden.get(id);
        if (!spot || !friend) return;
        closeTo = id;
        friend.want = 1;
        // Koda steps aside while the view comes in, so nobody stands in front.
        const aside = besideSpot(spot, koda.pose(), map);
        view.flyTo({ x: spot.x, y: 0.1, z: spot.z + 0.3 }, CLOSE, 0, { seconds: 0.9, pitch: 0.3 });
        const { x, z } = koda.pose();
        // Also when Koda was only walking past: this ends that walk.
        if (walking() || Math.hypot(aside.x - x, aside.z - z) > 0.25) {
          const mine = ++trip;
          if (motion) await koda.walkPath(ways.route({ x, z }, aside), WALK);
          else koda.place({ ...aside, y: 0 });
          if (gone || mine !== trip) return;
        }
        await koda.lookAt({ x: spot.x, y: 0, z: spot.z });
        if (motion && !gone) void koda.nod();
      },
      leave() {
        closeTo = null;
        view.flyTo(eyeOn(koda.pose()), 1, undefined, { seconds: 0.7, chase: true });
      },
      async find(id) {
        const friend = hidden.get(id);
        if (!friend) return;
        hidden.delete(id);
        goal = undefined;
        rustle(id);
        const { node } = friend;
        motions.remove(node, true);
        void koda.cheer(0.9);
        hear("leap", friend.spot);
        hear(soundOf(friend.kind), friend.spot);
        // Out it jumps, to the free side of Koda, in front of the hiding place.
        const { x, z } = koda.pose();
        const side = x < friend.spot.x ? 1 : -1;
        const to = pushOut({ x: friend.spot.x + side * 0.35, z: z + 0.55 }, 0.3, map.solids, map.area);
        await reactions.react(node, { move: "hopTo", to: { x: to.x, y: 0, z: to.z }, height: 1.5 });
        if (gone) return;
        node.rotation.set(0, 0, 0);
        hear("land");
        if (motion) sparkles.puff(node.position.x, 0.3, node.position.z, 1);
        koda.restFacing(0);
        void koda.face(0);
        await reactions.react(node, { move: "pop", from: 0.75 });
        hear("dance");
        for (let n = 0; n < 2 && !gone && motion; n++) await reactions.react(node, { move: "hop", height: 0.45 });
        if (gone) return;
        if (!isAlive(friend.kind)) {
          /* A thing jumps into Koda's bag. */
          const at = koda.pose();
          hear("bag");
          await reactions.react(node, { move: "hopTo", to: { x: at.x, y: 0.55, z: at.z - 0.1 }, height: 0.9 });
          if (gone) return;
          if (motion) sparkles.puff(at.x, 0.9, at.z + 0.2, 0.8);
          root.remove(node);
          disposeTree(node);
          return;
        }
        followers.push({ node, joined: true, hop: 0 });
      },
      async refuse(id) {
        const friend = hidden.get(id);
        if (friend) await reactions.react(friend.node, { move: "shake" });
      },
      async cheer() {
        koda.restFacing(0);
        await koda.face(0);
        hear("dance");
        followers.forEach(({ node }, i) => void pause(i * 0.12).then(() => gone || void reactions.react(node, { move: "hop", height: 0.5 })));
        await pause(hopSeconds(0.5));
        if (!gone) await koda.dance(1.6);
      },
      call: (thing) => hear(soundOf(thing.kind)),
      help() {
        if (playing && !closeTo) helpOut(compass.help() as Exclude<Help, 0>);
      },
      land: () => map,
      where: () => ({ x: koda.pose().x, z: koda.pose().z }),
      talk: (on) => koda.talk(on),
      focus() {
        const { x, y, z } = koda.pose();
        return { x, y, z };
      },
      update(dt) {
        for (const wait of [...waits]) {
          wait.left -= dt;
          if (wait.left > 0) continue;
          waits.delete(wait);
          wait.done();
        }
        const pose = koda.step(dt);
        if (!closeTo && movedOn(land, middle, pose)) enter({ x: pose.x, z: pose.z });
        const next = waiting.shift();
        if (next) lay(next);
        far.position.set(pose.x, 0, pose.z);
        scenery.follow?.(pose);
        scenery.update?.(dt);
        if (pose.footfall) {
          dust.puff(pose.x, 0.02, pose.z, 0.25);
          hear(map.drawing.bridges.some((b) => Math.abs(b.z - pose.z) < 1 && Math.abs(b.x - pose.x) < map.drawing.waterWidth / 2 + 0.4) ? "plank" : "step");
        }
        driveAvatar(avatar, pose);
        walkBehind(dt);
        sun.position.set(pose.x + 5, 12, pose.z + 7);
        sun.target.position.set(pose.x, 0, pose.z - 2);

        if (playing && !closeTo) {
          notice();
          const here = map.zones.find((one) => Math.hypot(one.x - pose.x, one.z - pose.z) < one.r);
          if (here && here.id !== zone) events.zone((zone = here.id), here.name);
          const to = goal ? spots.get(goal) : undefined;
          measure += dt;
          if (to && nearTo !== goal && measure > 0.25) {
            // Never pulls a child who is walking; the wait goes on once Koda stands.
            const level = compass.step(walking() ? 0 : measure, Math.hypot(to.x - pose.x, to.z - pose.z));
            measure = 0;
            if (level) helpOut(level);
          }
        }
        let i = 0;
        for (const friend of hidden.values()) {
          i++;
          if (friend.out === friend.want || reactions.busy(friend.node)) continue;
          motions.remove(friend.node);
          const step = motion ? dt / PEEK_SECONDS : 1;
          friend.out = friend.want > friend.out ? Math.min(friend.want, friend.out + step) : Math.max(friend.want, friend.out - step);
          const k = friend.out * friend.out * (3 - 2 * friend.out);
          for (const axis of ["x", "y", "z"] as const) friend.node.position[axis] = friend.shy[axis] + (friend.bold[axis] - friend.shy[axis]) * k;
          if (friend.out === friend.want) settle(friend, i);
        }
        /* The place itself: water, wind, a far bell. */
        ambience.forEach((one) => {
          one.left -= dt;
          if (one.left > 0) return;
          one.left = one.every * (0.8 + Math.random() * 0.4);
          if (!closeTo) hear(one.id, one);
        });
        /* A clue to notice: now and then one that is not far rustles and calls. */
        tease -= dt;
        if (tease <= 0 && motion && playing) {
          tease = 3.5 + Math.random() * 2.5;
          const near = [...hidden.values()].filter(({ spot }) => spot.id !== nearTo && Math.hypot(spot.x - pose.x, spot.z - pose.z) < 9);
          const one = near[Math.floor(Math.random() * near.length)];
          if (one) {
            rustle(one.spot.id);
            if (Math.random() < 0.5) hear(soundOf(one.kind), one.spot);
          }
        }
        seeThrough(dt);
        showCheck();
        sounds?.update(pose);
        dust.update(dt);
        sparkles.update(dt);
        leaves.update(dt);
      },
      dispose() {
        gone = true;
        waits.forEach((wait) => wait.done());
        waits.clear();
        check?.remove();
        koda.idle(true);
        sounds?.stop();
        dust.dispose();
        sparkles.dispose();
        leaves.dispose();
        root.remove(avatar.root);
        scene.remove(root);
        scene.fog = null;
        disposeTree(root);
        sun.dispose();
      },
    };
  };
}
