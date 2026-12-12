import type { Object3D, Sprite } from "three";
import type { PlaceBuilder, PlaceHandle } from "../../../kit/world3d/World3D";
import { hopPath, type Vec3 } from "../../../kit/world3d/physics";
import { disposeTree } from "../../../kit/world3d/avatar/loadAvatar";
import { POND } from "./duckPondLayout";

export interface DuckPondHandle extends PlaceHandle {
  /** Show the child's number on a duck they tapped. `badges: false` hides it. */
  markCounted(id: string, n: number, badges: boolean): void;
  clearCounts(): void;
  /** Counted ducks hop to the bank in tap order. Resolves when they stand in the row. */
  lineUp(order: readonly string[]): Promise<void>;
  cheer(): void;
  think(): void;
}

const HOP_SECONDS = 0.45;
const HOP_GAP = 0.12;

/**
 * Duck Pond: ducklings on a pond, Koda on the bank. Low-poly, built from
 * primitives so it loads with no network. The camera never moves while the
 * child counts (the calm counting moment), and frames the pond and the bank.
 */
export function buildDuckPond(layout: { swim: Vec3[]; bank: Vec3[] }): PlaceBuilder<DuckPondHandle> {
  return ({ three, scene, camera, motion, avatar }) => {
    const { Mesh, MeshStandardMaterial, SphereGeometry, ConeGeometry, CylinderGeometry, BoxGeometry, Group, Color } = three;
    const root = new Group();
    scene.add(root);
    scene.background = new Color("#cfeaf6");
    root.add(new three.HemisphereLight("#ffffff", "#7a9a6a", 1.7));
    const sun = new three.DirectionalLight("#ffffff", 1.4);
    sun.position.set(3, 8, 5);
    root.add(sun);

    const mat = (color: string) => new MeshStandardMaterial({ color, roughness: 0.8 });
    const grass = new Mesh(new BoxGeometry(14, 0.2, 10), mat("#9cc37a"));
    grass.position.set(0, -0.1, -1);
    root.add(grass);
    const water = new Mesh(new CylinderGeometry(1, 1, 0.06, 40), mat("#5bb4dc"));
    water.scale.set((POND.maxX - POND.minX) / 2 + 0.7, 1, (POND.maxZ - POND.minZ) / 2 + 0.5);
    water.position.set(0, 0.01, (POND.maxZ + POND.minZ) / 2);
    root.add(water);
    const bank = new Mesh(new BoxGeometry(7.2, 0.1, 0.9), mat("#d9bd8c"));
    bank.position.set(0, 0.06, -2.1);
    root.add(bank);

    const ducks = new Map<string, { node: Object3D; home: Vec3; badge?: Sprite; phase: number }>();
    layout.swim.forEach((p, i) => {
      const duck = new Group();
      const body = new Mesh(new SphereGeometry(0.3, 18, 12), mat("#fbfbf4"));
      body.scale.set(1.15, 0.8, 0.9);
      body.position.y = 0.22;
      const head = new Mesh(new SphereGeometry(0.18, 16, 12), mat("#fbfbf4"));
      head.position.set(0.24, 0.5, 0);
      const beak = new Mesh(new ConeGeometry(0.07, 0.18, 10), mat("#f08a3c"));
      beak.rotation.z = -Math.PI / 2;
      beak.position.set(0.44, 0.48, 0);
      for (const z of [-0.09, 0.09]) {
        const eye = new Mesh(new SphereGeometry(0.03, 8, 6), mat("#24203a"));
        eye.position.set(0.36, 0.56, z);
        duck.add(eye);
      }
      duck.add(body, head, beak);
      duck.position.set(p.x, p.y, p.z);
      duck.rotation.y = i % 2 ? 0.5 : -0.4;
      root.add(duck);
      ducks.set(`duck-${i}`, { node: duck, home: p, phase: i * 1.7 });
    });

    avatar.root.position.set(-3.6, 0.1, -2.1);
    avatar.root.rotation.y = 0.5;
    root.add(avatar.root);

    camera.position.set(0, 5.4, 6.4);
    camera.lookAt(0, 0, -0.4);
    camera.fov = 42;
    camera.updateProjectionMatrix();

    const badgeFor = (n: number): Sprite => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 128;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#6d4fd8";
      ctx.beginPath();
      ctx.arc(64, 64, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 72px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(n), 64, 68);
      const sprite = new three.Sprite(new three.SpriteMaterial({ map: new three.CanvasTexture(canvas), depthTest: false }));
      sprite.scale.set(0.55, 0.55, 1);
      sprite.position.set(0, 1.05, 0);
      return sprite;
    };

    type Hop = { node: Object3D; from: Vec3; to: Vec3; start: number };
    let hops: Hop[] = [];
    let hopsDone: (() => void) | undefined;
    let reactionStart = -1;
    let thinkUntil = 0;
    let clock = 0;

    const handle: DuckPondHandle = {
      pickables: () => new Map([...ducks].map(([id, d]) => [id, d.node])),
      markCounted(id, n, badges) {
        const duck = ducks.get(id);
        if (!duck || duck.badge || !badges) return;
        duck.badge = badgeFor(n);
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
          duck.node.position.set(duck.home.x, duck.home.y, duck.home.z);
        }
      },
      lineUp(order) {
        const targets = order.map((id, i) => ({ duck: ducks.get(id), to: layout.bank[i] }));
        if (!motion) {
          for (const { duck, to } of targets) duck?.node.position.set(to.x, to.y, to.z);
          return Promise.resolve();
        }
        hops = targets.flatMap(({ duck, to }, i) =>
          duck ? [{ node: duck.node, from: { ...duck.node.position }, to, start: clock + i * (HOP_SECONDS + HOP_GAP) }] : [],
        );
        return new Promise<void>((resolve) => (hopsDone = resolve));
      },
      cheer() {
        reactionStart = clock;
      },
      think() {
        thinkUntil = clock + 1.2;
      },
      update(dt) {
        clock += dt;
        if (motion) {
          for (const duck of ducks.values()) {
            if (hops.some((h) => h.node === duck.node)) continue;
            if (duck.node.position.z > -1.6) duck.node.position.y = duck.home.y + Math.sin(clock * 2 + duck.phase) * 0.025;
          }
        }
        if (hops.length) {
          let finished = true;
          for (const hop of hops) {
            const t = (clock - hop.start) / HOP_SECONDS;
            if (t < 1) finished = false;
            if (t < 0) continue;
            const p = hopPath(hop.from, hop.to, t, 0.7);
            hop.node.position.set(p.x, p.y, p.z);
          }
          if (finished) {
            hops = [];
            hopsDone?.();
            hopsDone = undefined;
          }
        }
        const since = clock - reactionStart;
        if (reactionStart >= 0 && since < 1.2) {
          const lift = motion ? Math.max(0, 1.68 * since - 4.4 * since * since) : 0;
          avatar.setPose({ delight: 1, wave: motion ? Math.sin(since * 12) * 0.5 + 0.5 : 0, jump: lift, squash: lift === 0 && since > 0.3 ? Math.min(1, (since - 0.38) / 0.3) : undefined });
        } else {
          avatar.setPose({ blink: Math.sin(clock * 1.3) > 0.985 ? 1 : 0, tilt: clock < thinkUntil ? 0.25 : 0 });
        }
      },
      dispose() {
        hopsDone?.();
        root.remove(avatar.root);
        scene.remove(root);
        disposeTree(root);
      },
    };
    return handle;
  };
}
