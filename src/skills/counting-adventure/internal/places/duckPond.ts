import type { Mesh, Object3D, Sprite } from "three";
import type { PlaceBuilder, PlaceHandle } from "../../../kit/world3d/World3D";
import { arcHeight, airTime, hopPath, springStep, type Vec3 } from "../../../kit/world3d/physics";
import { disposeTree } from "../../../kit/world3d/avatar/loadAvatar";
import { buildOutdoor } from "../../../kit/world3d/scenery";
import { POND } from "./duckPondLayout";

export interface DuckPondHandle extends PlaceHandle {
  /** Show the child's number on a duck they tapped. `badges: false` hides it. */
  markCounted(id: string, n: number, badges: boolean): void;
  clearCounts(): void;
  /** Counted ducks hop to the bank in tap order. Resolves when they stand in the row. */
  lineUp(order: readonly string[]): Promise<void>;
  cheer(): void;
  think(): void;
  /** Koda talks (mouth and head move) while a voice line plays. */
  talk(on: boolean): void;
}

const HOP_SECONDS = 0.5;
const KODA_Z = -2.95;
const KODA_SPEED = 2.4;
const KODA_MIN_X = -3.8;
const KODA_MAX_X = 3.8;
const HOP_GAP = 0.14;
/** Koda's small hop when a duck is counted, and the big one at the end. */
const SMALL_HOP = 1.1;
const BIG_HOP = 2.2;

interface Duck {
  node: Object3D;
  body: Object3D;
  home: Vec3;
  phase: number;
  badge?: Sprite;
  badgeScale: { x: number; v: number };
  /** Seconds since tapped, for the little jump; −1 = not jumping. */
  jumpAt: number;
  onBank: boolean;
}

interface Ripple {
  mesh: Mesh;
  start: number;
  life: number;
  size: number;
}

/**
 * Duck Pond: ducklings paddling on a pond, Koda on the bank. Low-poly, built
 * from primitives so it loads with no network.
 *
 * Alive but fair to count: ducks paddle in small circles around their own spot
 * (never past each other), and the camera never moves while the child counts.
 * Every tap answers back: the duck jumps with a splash, its number pops up, and
 * Koda turns to it and hops. Counted ducks then hop to the bank as a row.
 */
export function buildDuckPond(layout: { swim: Vec3[]; bank: Vec3[] }): PlaceBuilder<DuckPondHandle> {
  return ({ three, scene, camera, motion, avatar }) => {
    const { Mesh: MeshCtor, SphereGeometry, ConeGeometry, CylinderGeometry, BoxGeometry, Group, TorusGeometry, MeshBasicMaterial, DodecahedronGeometry } = three;
    const world = buildOutdoor(three, scene, motion);
    const root = world.root;
    const add = world.add;

    /* The pond: sunk water inside a raised, stony rim, so it reads as a real pond. */
    const pondW = (POND.maxX - POND.minX) / 2 + 0.8;
    const pondD = (POND.maxZ - POND.minZ) / 2 + 0.6;
    const pondZ = (POND.maxZ + POND.minZ) / 2;
    const rim = add(root, new TorusGeometry(1, 0.09, 8, 48), "#a7b59a", 0, 0.03, pondZ);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(pondW + 0.05, pondD + 0.05, 1.4);
    const bed = add(root, new CylinderGeometry(1, 1, 0.05, 48), "#3c86a8", 0, -0.04, pondZ);
    bed.scale.set(pondW, 1, pondD);
    const water = new MeshCtor(
      new CylinderGeometry(1, 1, 0.04, 48),
      new three.MeshStandardMaterial({ color: "#58b9e4", roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88 }),
    );
    water.position.set(0, 0.03, pondZ);
    water.scale.set(pondW, 1, pondD);
    water.receiveShadow = true;
    root.add(water);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + (i % 3) * 0.05;
      const r = 0.12 + ((i * 37) % 10) / 100;
      const stone = add(root, new DodecahedronGeometry(r, 0), i % 3 ? "#b9bcae" : "#9ea493", Math.cos(a) * (pondW + 0.12), r * 0.45, pondZ + Math.sin(a) * (pondD + 0.12));
      stone.rotation.set(i, i * 2, 0);
      if (Math.sin(a) < -0.55 && Math.abs(Math.cos(a)) < 0.75) stone.visible = false; // gap for the bank
    }
    /* The sandy bank where the counted ducks line up. */
    add(root, new BoxGeometry(7.6, 0.14, 1.05), "#e4c792", 0, 0.07, -2.12);

    /* Lily pads and reeds on the water's edge. */
    for (const [x, z, r] of [[-3.3, 1.25, 0.32], [2.9, -0.85, 0.28], [3.45, 1.3, 0.22], [-2.7, -0.9, 0.24]] as const) {
      const pad = add(root, new CylinderGeometry(r, r, 0.02, 20), "#5d9b4a", x, 0.06, z);
      pad.rotation.y = x;
      pad.castShadow = false;
    }
    const reeds: Object3D[] = [];
    for (const [x, z] of [[-4.0, 0.3], [-3.85, 0.95], [4.05, 0.1], [3.95, -0.45], [4.1, 0.65]] as const) {
      for (let k = 0; k < 3; k++) {
        const reed = new Group();
        reed.position.set(x + k * 0.12, 0, z + (k % 2) * 0.1);
        add(reed, new CylinderGeometry(0.025, 0.035, 0.9 + k * 0.15, 6), "#5f8f3a", 0, 0.45 + k * 0.07);
        add(reed, new CylinderGeometry(0.06, 0.06, 0.22, 8), "#8a5a35", 0, 0.95 + k * 0.15);
        root.add(reed);
        reeds.push(reed);
      }
    }

    /* Ducks: body, tail, head, beak, eyes, a little wing. */
    const ducks = new Map<string, Duck>();
    layout.swim.forEach((p, i) => {
      const duck = new Group();
      const body = new Group();
      duck.add(body);
      add(body, new SphereGeometry(0.3, 18, 12), "#fffdf2", 0, 0.22).scale.set(1.2, 0.78, 0.92);
      add(body, new ConeGeometry(0.12, 0.22, 10), "#fffdf2", -0.36, 0.34).rotation.z = Math.PI / 2.6;
      add(body, new SphereGeometry(0.15, 12, 8), "#f4eedb", 0, 0.3, 0.2).scale.set(1.3, 0.6, 0.5);
      add(body, new SphereGeometry(0.15, 12, 8), "#f4eedb", 0, 0.3, -0.2).scale.set(1.3, 0.6, 0.5);
      add(body, new SphereGeometry(0.19, 16, 12), "#fffdf2", 0.26, 0.55);
      const beak = add(body, new ConeGeometry(0.075, 0.2, 10), "#f28b30", 0.49, 0.52);
      beak.rotation.z = -Math.PI / 2;
      for (const z of [-0.1, 0.1]) add(body, new SphereGeometry(0.032, 8, 6), "#24203a", 0.38, 0.6, z);
      duck.position.set(p.x, p.y, p.z);
      duck.rotation.y = i % 2 ? 0.6 : -0.5;
      root.add(duck);
      ducks.set(`duck-${i}`, { node: duck, body, home: p, phase: i * 1.9, badgeScale: { x: 0, v: 0 }, jumpAt: -1, onBank: false });
    });

    /* Koda walks the grass path behind the bank, so the row of ducks stays in front. */
    avatar.root.position.set(-3.6, 0.02, KODA_Z);
    avatar.root.rotation.y = 0.6;
    root.add(avatar.root);

    /* Low enough to feel like standing at the pond, high enough that no duck hides another. */
    camera.position.set(0, 3.9, 7.4);
    camera.lookAt(0, 0.2, -0.4);
    camera.fov = 44;
    camera.updateProjectionMatrix();

    const badgeFor = (n: number): Sprite => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 128;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(64, 64, 60, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6d4fd8";
      ctx.beginPath();
      ctx.arc(64, 64, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 70px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(n), 64, 68);
      const sprite = new three.Sprite(new three.SpriteMaterial({ map: new three.CanvasTexture(canvas), depthTest: false }));
      sprite.position.set(0.1, 1.1, 0);
      sprite.renderOrder = 10;
      return sprite;
    };

    /* Splash rings: one on every tap, and a slow one now and then on the water. */
    const ripples: Ripple[] = [];
    const ripple = (x: number, z: number, size: number, life: number) => {
      if (!motion) return;
      const mesh = new MeshCtor(new TorusGeometry(1, 0.035, 6, 32), new MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.8 }));
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(x, 0.07, z);
      root.add(mesh);
      ripples.push({ mesh, start: clock, life, size });
    };

    type Hop = { duck: Duck; from: Vec3; to: Vec3; start: number };
    let hops: Hop[] = [];
    let hopsDone: (() => void) | undefined;
    let kodaHopAt = -1;
    let kodaHopLaunch = SMALL_HOP;
    let cheerUntil = -1;
    let thinkUntil = 0;
    let talking = false;
    let pointUntil = -1;
    const smooth = { delight: 0, point: 0, talk: 0 };
    /** After looking at a counted duck, Koda turns back to the child. */
    let faceChildAt = -1;
    let kodaFacing = { x: avatar.root.rotation.y, v: 0 };
    let kodaTarget = avatar.root.rotation.y;
    let nextAmbient = 1.5;
    let clock = 0;

    /* Where Koda is walking to, and whether to hop on arrival. */
    let kodaGoalX = avatar.root.position.x;
    let hopOnArrival = false;
    let lookAt: Vec3 | null = null;
    const faceToward = (p: Vec3) => {
      kodaTarget = Math.atan2(p.x - avatar.root.position.x, p.z - avatar.root.position.z);
    };
    /** Walk along the path to stand behind `x`, then look at `look`. Instant with reduced motion. */
    const walkTo = (x: number, look: Vec3 | null, hop: boolean) => {
      kodaGoalX = Math.min(KODA_MAX_X, Math.max(KODA_MIN_X, x));
      lookAt = look;
      hopOnArrival = hop;
      if (!motion) {
        avatar.root.position.x = kodaGoalX;
        if (look) faceToward(look);
      }
    };

    const handle: DuckPondHandle = {
      pickables: () => new Map([...ducks].map(([id, d]) => [id, d.node])),
      orbit: { target: { x: 0, y: 0.2, z: -0.5 }, yawLimit: 0.85, minPitch: 0.22, maxPitch: 1.0 },
      markCounted(id, n, badges) {
        const duck = ducks.get(id);
        if (!duck || duck.badge) return;
        duck.jumpAt = clock;
        ripple(duck.node.position.x, duck.node.position.z, 0.9, 0.9);
        walkTo(duck.node.position.x - 0.6, { x: duck.node.position.x, y: 0, z: duck.node.position.z }, true);
        if (!badges) return;
        duck.badge = badgeFor(n);
        duck.badgeScale = motion ? { x: 0, v: 0 } : { x: 0.62, v: 0 };
        duck.badge.scale.setScalar(duck.badgeScale.x);
        duck.node.add(duck.badge);
      },
      clearCounts() {
        hops = [];
        hopsDone?.();
        hopsDone = undefined;
        for (const duck of ducks.values()) {
          if (duck.badge) {
            duck.node.remove(duck.badge);
            disposeTree(duck.badge);
            duck.badge = undefined;
          }
          duck.onBank = false;
          duck.jumpAt = -1;
          duck.node.position.set(duck.home.x, duck.home.y, duck.home.z);
        }
      },
      lineUp(order) {
        const targets = order.map((id, i) => ({ duck: ducks.get(id), to: layout.bank[i] }));
        const last = layout.bank[order.length - 1];
        walkTo((last?.x ?? 0) + 1.1, { x: 0, y: 0, z: 6 }, false);
        if (!motion) {
          for (const { duck, to } of targets) {
            if (!duck) continue;
            duck.onBank = true;
            duck.node.position.set(to.x, to.y, to.z);
            duck.node.rotation.y = -Math.PI / 2 + 0.0001;
          }
          return Promise.resolve();
        }
        hops = targets.flatMap(({ duck, to }, i) => {
          if (!duck) return [];
          duck.onBank = true;
          return [{ duck, from: { x: duck.node.position.x, y: duck.node.position.y, z: duck.node.position.z }, to, start: clock + i * (HOP_SECONDS + HOP_GAP) }];
        });
        return new Promise<void>((resolve) => (hopsDone = resolve));
      },
      cheer() {
        cheerUntil = clock + 1.6;
        kodaHopAt = clock;
        kodaHopLaunch = BIG_HOP;
        kodaTarget = 0;
      },
      think() {
        thinkUntil = clock + 1.2;
      },
      talk(on) {
        talking = on;
      },
      update(dt) {
        clock += dt;
        world.update(dt, clock);

        /* Scenery: clouds drift, reeds sway, the odd ripple on the water. */
        if (motion) {
          for (const [i, reed] of reeds.entries()) reed.rotation.z = Math.sin(clock * 1.4 + i) * 0.06;
          if (clock > nextAmbient) {
            nextAmbient = clock + 1.6 + ((clock * 7.3) % 1.5);
            ripple(POND.minX + ((clock * 3.7) % (POND.maxX - POND.minX)), POND.minZ + ((clock * 5.1) % (POND.maxZ - POND.minZ)), 0.6, 2.2);
          }
        }
        for (let i = ripples.length - 1; i >= 0; i--) {
          const r = ripples[i];
          const t = (clock - r.start) / r.life;
          if (t >= 1) {
            root.remove(r.mesh);
            disposeTree(r.mesh);
            ripples.splice(i, 1);
            continue;
          }
          r.mesh.scale.setScalar(0.25 + t * r.size);
          (r.mesh.material as InstanceType<typeof MeshBasicMaterial>).opacity = 0.8 * (1 - t);
        }

        /* Ducks paddle a small circle around their own spot, bob, and jump when counted. */
        for (const duck of ducks.values()) {
          if (duck.badge && duck.badgeScale.x < 0.62) {
            duck.badgeScale = springStep(duck.badgeScale, 0.62, dt, 220, 14);
            duck.badge.scale.setScalar(Math.max(0, duck.badgeScale.x));
          }
          if (!motion || hops.some((h) => h.duck === duck)) continue;
          if (duck.onBank) {
            duck.body.rotation.z = Math.sin(clock * 6 + duck.phase) * 0.06;
            continue;
          }
          const a = clock * 0.55 + duck.phase;
          duck.node.position.x = duck.home.x + Math.cos(a) * 0.12;
          duck.node.position.z = duck.home.z + Math.sin(a) * 0.05;
          duck.node.rotation.y = -a + Math.PI;
          let lift = Math.sin(clock * 2.4 + duck.phase) * 0.025;
          if (duck.jumpAt >= 0) {
            const since = clock - duck.jumpAt;
            const h = arcHeight(since, 2.0);
            if (since > airTime(2.0)) duck.jumpAt = -1;
            lift += h;
            duck.body.rotation.x = h > 0 ? Math.sin(since * 20) * 0.15 : 0;
          }
          duck.node.position.y = duck.home.y + lift;
        }

        /* The row: each counted duck hops to the bank in the child's order. */
        if (hops.length) {
          let finished = true;
          for (const hop of hops) {
            const t = (clock - hop.start) / HOP_SECONDS;
            if (t < 1) finished = false;
            if (t < 0) continue;
            const p = hopPath(hop.from, hop.to, t, 0.9);
            hop.duck.node.position.set(p.x, p.y, p.z);
            hop.duck.node.rotation.y = -Math.PI / 2 + 0.0001;
            if (t >= 1 && t < 1 + 0.05 / HOP_SECONDS) ripple(hop.to.x, hop.to.z, 0.5, 0.5);
          }
          if (finished) {
            hops = [];
            hopsDone?.();
            hopsDone = undefined;
          }
        }

        /* Koda: walks to each counted duck, hops, cheers at the end, breathes in between. */
        let stride = 0;
        const gap = kodaGoalX - avatar.root.position.x;
        if (motion && Math.abs(gap) > 0.04) {
          avatar.root.position.x += Math.sign(gap) * Math.min(Math.abs(gap), KODA_SPEED * dt);
          kodaTarget = Math.sign(gap) * (Math.PI / 2);
          stride = Math.sin(clock * 11);
        } else if (lookAt) {
          faceToward(lookAt);
          lookAt = null;
          faceChildAt = clock + 1.1;
          pointUntil = clock + 0.9;
          if (hopOnArrival) {
            hopOnArrival = false;
            kodaHopAt = clock;
            kodaHopLaunch = SMALL_HOP;
          }
        }
        if (faceChildAt >= 0 && clock > faceChildAt && Math.abs(kodaGoalX - avatar.root.position.x) <= 0.04) {
          kodaTarget = 0;
          faceChildAt = -1;
        }
        kodaFacing = springStep(kodaFacing, kodaTarget, dt, 60, 12);
        avatar.root.rotation.y = kodaFacing.x;
        const hopSince = clock - kodaHopAt;
        const jump = motion && kodaHopAt >= 0 ? arcHeight(hopSince, kodaHopLaunch) : 0;
        const landed = kodaHopAt >= 0 && hopSince > airTime(kodaHopLaunch);
        const squash = motion && landed && hopSince < airTime(kodaHopLaunch) + 0.3 ? (hopSince - airTime(kodaHopLaunch)) / 0.3 : undefined;
        const cheering = clock < cheerUntil;
        /*
         * Each channel eases toward its target, so Koda moves like a character,
         * not a switch. Arms go up only to cheer; talking is the mouth and one
         * slow explaining paw; a counted duck gets a point.
         */
        const pointing = clock < pointUntil;
        const targets = {
          delight: cheering ? 1 : kodaHopAt >= 0 && hopSince < 0.5 ? 0.35 : 0,
          point: pointing ? 1 : talking && motion ? 0.28 + 0.14 * Math.sin(clock * 2.1) : 0,
          talk: talking ? 0.3 + 0.5 * Math.abs(Math.sin(clock * 9)) : 0,
        };
        const ease = motion ? Math.min(1, dt * 9) : 1;
        smooth.delight += (targets.delight - smooth.delight) * ease;
        smooth.point += (targets.point - smooth.point) * ease;
        smooth.talk += (targets.talk - smooth.talk) * Math.min(1, dt * 20);
        avatar.setPose({
          jump,
          squash,
          delight: smooth.delight,
          wave: cheering && motion ? Math.sin(clock * 6.5) : 0,
          talk: smooth.talk,
          point: smooth.point,
          stride,
          blink: Math.sin(clock * 1.3) > 0.985 ? 1 : 0,
          tilt: clock < thinkUntil ? 0.25 : motion ? Math.sin(clock * 0.9) * 0.035 : 0,
        });
        if (cheering && motion && jump === 0 && hopSince > airTime(kodaHopLaunch) + 0.35) {
          kodaHopAt = clock;
        }
      },
      dispose() {
        hopsDone?.();
        root.remove(avatar.root);
        scene.remove(root);
        scene.fog = null;
        disposeTree(root);
      },
    };
    return handle;
  };
}
