import { createActor } from "../avatar/actor";
import { driveAvatar } from "../avatar/drive";
import { disposeTree } from "../avatar/loadAvatar";
import { createConfetti } from "../effects/confetti";
import { buildStar } from "../props/star";
import { buildOutdoor } from "../scenery";
import type { PlaceBuilder, PlaceHandle } from "../World3D";

export interface ResultsPlaceSpec {
  /** Stars earned, 1 to 3. The others stay pale. */
  stars: 1 | 2 | 3;
  /** A big win: Koda spins and dances, with more confetti. */
  celebrating: boolean;
  /** Short praise on the podium, e.g. "Well done!". */
  banner: string;
}

const PODIUM = 0.5;
/** Where the stars stand: an arc over Koda's head. */
const STARS = [
  { x: -1.15, y: 2.3 },
  { x: 0, y: 2.78 },
  { x: 1.15, y: 2.3 },
] as const;

/** The praise, drawn large on the front of the podium. */
function plaque(three: typeof import("three"), text: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 208;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(8, 8, 1008, 192, 80);
    ctx.fill();
    let size = 132;
    const font = () => (ctx.font = `800 ${size}px system-ui, -apple-system, 'Noto Sans Khmer', sans-serif`);
    font();
    while (size > 60 && ctx.measureText(text).width > 900) {
      size -= 6;
      font();
    }
    ctx.fillStyle = "#4c1d95";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 512, 110);
  }
  const texture = new three.CanvasTexture(canvas);
  texture.colorSpace = three.SRGBColorSpace;
  texture.anisotropy = 4;
  const mesh = new three.Mesh(new three.PlaneGeometry(2.1, 2.1 * (208 / 1024)), new three.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }));
  return { mesh, dispose: () => texture.dispose() };
}

/**
 * The end of a lesson in 3D: Koda on a podium, the earned stars popping in one
 * by one overhead with confetti, then a dance (a big win) or a wave. Without
 * motion everything is simply there.
 */
export function buildResultsPlace({ stars, celebrating, banner }: ResultsPlaceSpec): PlaceBuilder<PlaceHandle> {
  return (ctx) => {
    const { three, scene, camera, motion, avatar } = ctx;
    const world = buildOutdoor(three, scene, ctx.motions);
    const { root, add } = world;
    camera.position.set(0, 2.0, 6.2);
    camera.lookAt(0, 1.4, 0);
    camera.fov = 35;
    camera.updateProjectionMatrix();

    add(root, new three.CylinderGeometry(1.2, 1.35, PODIUM, 40), "#7c5cd6", 0, PODIUM / 2);
    add(root, new three.CylinderGeometry(1.22, 1.22, 0.06, 40), "#c9b8f7", 0, PODIUM - 0.02);
    const sign = plaque(three, banner);
    sign.mesh.position.set(0, PODIUM / 2, 1.38);
    root.add(sign.mesh);

    root.add(avatar.root);
    const koda = createActor({ x: 0, y: PODIUM, z: 0 }, 0);
    koda.restFacing(0);
    const confetti = createConfetti(three, root, 30, 4);

    const earned: import("three").Object3D[] = [];
    STARS.forEach((at, i) => {
      const won = i < stars;
      const star = won ? buildStar(three, { face: "#a47cff", glow: "#7c3aed" }) : buildStar(three, { face: "#ffffff", glow: "#b9a8ea" });
      star.material.emissiveIntensity = won ? 0.75 : 0.6;
      if (!won) star.material.opacity = 0.7;
      star.position.set(at.x, at.y, 0);
      star.castShadow = false;
      if (!won) star.scale.setScalar(0.8);
      root.add(star);
      if (!won) return;
      earned.push(star);
      if (motion) star.visible = false;
      ctx.motions.add(star, { motion: "bob", amount: 0.04, speed: 0.6 });
    });

    let gone = false;
    const wait = (s: number) => new Promise<void>((done) => window.setTimeout(done, s * 1000));
    const show = async () => {
      await wait(0.45);
      for (const star of earned) {
        if (gone) return;
        star.visible = true;
        confetti.burst({ x: star.position.x, y: star.position.y - 0.3, z: 0.2 });
        void koda.yay();
        void ctx.reactions.react(star, { move: "pop" });
        await wait(0.5);
      }
      if (gone) return;
      if (!celebrating) return void koda.waveHello(2.4);
      confetti.burst({ x: 0, y: PODIUM + 1.4, z: 0.4 });
      await koda.spin();
      if (!gone) void koda.dance(3);
    };
    if (motion) void show();

    return {
      pickables: () => new Map(),
      focus: () => ({ x: 0, y: PODIUM, z: 0 }),
      update(dt) {
        driveAvatar(avatar, koda.step(dt));
        confetti.update(dt);
      },
      dispose() {
        gone = true;
        confetti.dispose();
        sign.dispose();
        root.remove(avatar.root);
        scene.remove(root);
        scene.fog = null;
        disposeTree(root);
      },
    };
  };
}
