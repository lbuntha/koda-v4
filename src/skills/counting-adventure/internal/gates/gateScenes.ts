import type { Object3D, Sprite } from "three";
import type { PlaceBuilder, PlaceHandle } from "../../../kit/world3d/World3D";
import { hopPath, type Vec3 } from "../../../kit/world3d/physics";
import { disposeTree } from "../../../kit/world3d/avatar/loadAvatar";
import { buildOutdoor, type Outdoor } from "../../../kit/world3d/scenery";

/** Every gate: tap things to number them; Koda reacts; `finish` plays the way through. */
export interface GateHandle extends PlaceHandle {
  mark(id: string, n: number): void;
  think(): void;
  talk(on: boolean): void;
  /** The way opens and Koda goes through. `side` picks a bridge. */
  finish(side?: "left" | "right"): Promise<void>;
}

const badge = (three: typeof import("three"), n: number): Sprite => {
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
  sprite.scale.setScalar(0.5);
  sprite.renderOrder = 10;
  return sprite;
};

interface Rig {
  world: Outdoor;
  /** Koda's walk/hop queue: each move resolves when done. */
  moveTo(p: Vec3, hop: boolean): Promise<void>;
  tick(dt: number): void;
  think(): void;
  talk(on: boolean): void;
  cheer(): void;
  dispose(): void;
}

/** Shared Koda + world behaviour for gate scenes. */
function gateRig(ctx: Parameters<PlaceBuilder<PlaceHandle>>[0], start: Vec3): Rig {
  const { three, scene, motion, avatar } = ctx;
  const world = buildOutdoor(three, scene, motion);
  avatar.root.position.set(start.x, start.y, start.z);
  world.root.add(avatar.root);
  let move: { from: Vec3; to: Vec3; start: number; dur: number; hop: boolean; done(): void } | undefined;
  let clock = 0;
  let thinkUntil = 0;
  let cheerUntil = -1;
  let talking = false;
  let talk = 0;
  return {
    world,
    moveTo(p, hop) {
      if (!motion) {
        avatar.root.position.set(p.x, p.y, p.z);
        return Promise.resolve();
      }
      const from = { x: avatar.root.position.x, y: avatar.root.position.y, z: avatar.root.position.z };
      const dist = Math.hypot(p.x - from.x, p.z - from.z);
      return new Promise<void>((done) => {
        move?.done();
        move = { from, to: p, start: clock, dur: hop ? 0.5 : Math.max(0.4, dist / 2.2), hop, done };
      });
    },
    tick(dt) {
      clock += dt;
      world.update(dt, clock);
      let stride = 0;
      let jump = avatar.root.position.y;
      if (move) {
        const t = Math.min(1, (clock - move.start) / move.dur);
        const p = move.hop ? hopPath(move.from, move.to, t, 0.6) : { x: move.from.x + (move.to.x - move.from.x) * t, y: move.to.y, z: move.from.z + (move.to.z - move.from.z) * t };
        avatar.root.position.set(p.x, p.y, p.z);
        jump = p.y;
        avatar.root.rotation.y = Math.atan2(move.to.x - move.from.x, move.to.z - move.from.z);
        stride = move.hop ? 0.5 : Math.sin(clock * 11);
        if (t >= 1) {
          const done = move.done;
          move = undefined;
          done();
        }
      } else {
        avatar.root.rotation.y += (0 - avatar.root.rotation.y) * Math.min(1, dt * 5);
      }
      talk += ((talking ? 0.3 + 0.5 * Math.abs(Math.sin(clock * 9)) : 0) - talk) * Math.min(1, dt * 20);
      const cheering = clock < cheerUntil;
      avatar.setPose({
        jump,
        stride,
        talk,
        delight: cheering ? 1 : 0,
        wave: cheering && motion ? Math.sin(clock * 6.5) : 0,
        blink: Math.sin(clock * 1.3) > 0.985 ? 1 : 0,
        tilt: clock < thinkUntil ? 0.25 : 0,
      });
    },
    think() {
      thinkUntil = clock + 1.2;
    },
    talk(on) {
      talking = on;
    },
    cheer() {
      cheerUntil = clock + 1.4;
    },
    dispose() {
      move?.done();
      world.root.remove(avatar.root);
      scene.remove(world.root);
      scene.fog = null;
      disposeTree(world.root);
    },
  };
}

const frame = (camera: import("three").PerspectiveCamera, x: number, y: number, z: number, lookZ: number) => {
  camera.position.set(x, y, z);
  camera.lookAt(0, 0.2, lookZ);
  camera.fov = 44;
  camera.updateProjectionMatrix();
};

/** Stepping stones: tap each stone once; Koda hops stone to stone and over to the far bank. */
export function buildStonesGate(stones: readonly Vec3[]): PlaceBuilder<GateHandle> {
  return (ctx) => {
    const { three, camera } = ctx;
    const near = { x: 0, y: 0, z: 2.9 };
    const far = { x: 0, y: 0, z: -2.9 };
    const rig = gateRig(ctx, near);
    const { add, root } = { add: rig.world.add, root: rig.world.root };
    const water = add(root, new three.BoxGeometry(12, 0.06, 4.2), "#4fb0de", 0, 0.01, 0);
    water.castShadow = false;
    const nodes = new Map<string, Object3D>();
    stones.forEach((p, i) => {
      const stone = add(root, new three.CylinderGeometry(0.42, 0.5, 0.18, 9), "#a9ad9f", p.x, 0.09, p.z);
      stone.scale.set(1, 1, 0.85);
      nodes.set(`stone-${i}`, stone);
    });
    frame(camera, 3.6, 4.4, 5.4, -0.4);
    let hops = 0;
    return {
      pickables: () => nodes,
      orbit: { target: { x: 0, y: 0.2, z: -0.4 }, yawLimit: 0.7, minPitch: 0.3, maxPitch: 1.0 },
      mark(id, n) {
        const stone = nodes.get(id);
        if (!stone) return;
        const b = badge(three, n);
        b.position.set(0, 0.7, 0);
        stone.add(b);
        const next = stones[hops++];
        if (next) void rig.moveTo({ x: next.x, y: 0.18, z: next.z }, true);
      },
      think: rig.think,
      talk: rig.talk,
      async finish() {
        await rig.moveTo(far, true);
        rig.cheer();
      },
      update: rig.tick,
      dispose: rig.dispose,
    };
  };
}

/** Lantern path: tap every lantern once to light it; the garden gate opens. */
export function buildLanternsGate(lanterns: readonly Vec3[], accent: string): PlaceBuilder<GateHandle> {
  return (ctx) => {
    const { three, camera } = ctx;
    const rig = gateRig(ctx, { x: -4.2, y: 0, z: 2.2 });
    const { add, root } = { add: rig.world.add, root: rig.world.root };
    const nodes = new Map<string, Object3D>();
    const lights: import("three").MeshStandardMaterial[] = [];
    lanterns.forEach((p, i) => {
      const g = new three.Group();
      g.position.set(p.x, 0, p.z);
      add(g, new three.CylinderGeometry(0.05, 0.05, 1.0, 6), "#5a4636", 0, 0.5);
      const glass = new three.MeshStandardMaterial({ color: "#d9d6e8", emissive: "#000000", roughness: 0.4 });
      const lamp = new three.Mesh(new three.SphereGeometry(0.22, 12, 10), glass);
      lamp.position.y = 1.15;
      g.add(lamp);
      lights.push(glass);
      root.add(g);
      nodes.set(`lantern-${i}`, g);
    });
    const gate = new three.Group();
    gate.position.set(0, 0, -3.2);
    add(gate, new three.BoxGeometry(0.2, 1.6, 0.2), "#8a5d3b", -1, 0.8);
    add(gate, new three.BoxGeometry(0.2, 1.6, 0.2), "#8a5d3b", 1, 0.8);
    const doorL = add(gate, new three.BoxGeometry(0.95, 1.2, 0.08), accent, -0.5, 0.7);
    const doorR = add(gate, new three.BoxGeometry(0.95, 1.2, 0.08), accent, 0.5, 0.7);
    root.add(gate);
    frame(camera, 0, 5, 6.2, -0.6);
    let open = 0;
    let opening = false;
    return {
      pickables: () => nodes,
      orbit: { target: { x: 0, y: 0.2, z: -0.6 }, yawLimit: 0.7, minPitch: 0.3, maxPitch: 1.0 },
      mark(id, n) {
        const node = nodes.get(id);
        if (!node) return;
        const i = Number(id.split("-")[1]);
        lights[i].color.set("#fff1d6");
        lights[i].emissive.set("#ff9f5a");
        lights[i].emissiveIntensity = 1.2;
        const b = badge(three, n);
        b.position.set(0, 1.75, 0);
        node.add(b);
        void rig.moveTo({ x: node.position.x - 0.7, y: 0, z: node.position.z + 0.5 }, false);
      },
      think: rig.think,
      talk: rig.talk,
      async finish() {
        opening = true;
        rig.cheer();
        await rig.moveTo({ x: 0, y: 0, z: -2.4 }, false);
        await rig.moveTo({ x: 0, y: 0, z: -4.2 }, false);
      },
      update(dt) {
        rig.tick(dt);
        if (opening && open < 1) {
          open = Math.min(1, open + dt * 1.5);
          doorL.rotation.y = -open * 1.4;
          doorR.rotation.y = open * 1.4;
        }
      },
      dispose: rig.dispose,
    };
  };
}

/** Two bridges over a stream: number the planks if you like, then cross the one with more. */
export function buildBridgesGate(planks: { left: number; right: number }): PlaceBuilder<GateHandle> {
  return (ctx) => {
    const { three, camera } = ctx;
    const rig = gateRig(ctx, { x: 0, y: 0, z: 3 });
    const { add, root } = { add: rig.world.add, root: rig.world.root };
    const water = add(root, new three.BoxGeometry(12, 0.06, 3.6), "#4fb0de", 0, 0.01, 0);
    water.castShadow = false;
    const nodes = new Map<string, Object3D>();
    const bridgeX = { left: -1.6, right: 1.6 } as const;
    for (const side of ["left", "right"] as const) {
      const n = planks[side];
      const x = bridgeX[side];
      for (const rail of [-0.55, 0.55]) add(root, new three.BoxGeometry(0.08, 0.08, 3.8), "#7a5232", x + rail, 0.45, 0);
      for (let i = 0; i < n; i++) {
        const z = 1.5 - (i * 3) / Math.max(1, n - 1);
        const plank = add(root, new three.BoxGeometry(1.1, 0.1, 0.42), i % 2 ? "#b98a5a" : "#c99a68", x, 0.25, z);
        nodes.set(`${side}-${i}`, plank);
      }
    }
    frame(camera, 0, 4.8, 6.4, -0.2);
    return {
      pickables: () => nodes,
      orbit: { target: { x: 0, y: 0.2, z: -0.2 }, yawLimit: 0.7, minPitch: 0.3, maxPitch: 1.0 },
      mark(id, n) {
        const plank = nodes.get(id);
        if (!plank) return;
        const b = badge(three, n);
        b.position.set(0, 0.55, 0);
        b.scale.setScalar(0.4);
        plank.add(b);
      },
      think: rig.think,
      talk: rig.talk,
      async finish(side = "left") {
        const x = bridgeX[side];
        await rig.moveTo({ x, y: 0.3, z: 2.2 }, false);
        await rig.moveTo({ x, y: 0.3, z: -2.2 }, false);
        await rig.moveTo({ x, y: 0, z: -3.2 }, true);
        rig.cheer();
      },
      update: rig.tick,
      dispose: rig.dispose,
    };
  };
}
