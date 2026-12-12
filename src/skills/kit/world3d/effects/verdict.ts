import type { Mesh, MeshBasicMaterial, PerspectiveCamera, Scene } from "three";
import { springStep, type Vec3 } from "../physics";
import { boardFit, burstConfetti, CONFETTI_COLORS, stepConfetti, type ClearBand, type ConfettiBit } from "./verdictMath";

/** What the verdict layer shows: right (with a star and confetti) or try again. */
export interface Verdict3D {
  /** Changes for every new verdict, so the same words can pop again. */
  key: string;
  tone: "correct" | "tryAgain";
  title: string;
  message?: string;
}

export interface VerdictLayer {
  /** `keepClear`: spots the board must not cover (the child's proof). */
  show(verdict: Verdict3D, focus: Vec3, keepClear?: readonly Vec3[]): void;
  hide(): void;
  /** `viewPx`: the stage's height in CSS pixels, to leave room for the button. */
  update(dt: number, viewPx: number): void;
  dispose(): void;
}

const TONE = {
  correct: { rim: "#10b981", deep: "#047857", soft: "#ecfdf5" },
  tryAgain: { rim: "#8b5cf6", deep: "#6d28d9", soft: "#f5f3ff" },
} as const;
const DISTANCE = 3;
const CONFETTI = 44;
/** Height of the Next button and its padding, in CSS pixels. */
const BUTTON_PX = 92;

/** Words on the board's face, drawn big and high-contrast so a child reads them at a glance. */
function drawFace(canvas: HTMLCanvasElement, verdict: Verdict3D): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: W, height: H } = canvas;
  const tone = TONE[verdict.tone];
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = tone.soft;
  ctx.beginPath();
  ctx.roundRect(14, 14, W - 28, H - 28, 64);
  ctx.fill();

  /* The badge: a tick for right, a curved "go again" arrow for try again. */
  const cx = 150;
  const cy = H / 2;
  ctx.fillStyle = tone.rim;
  ctx.beginPath();
  ctx.arc(cx, cy, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 22;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (verdict.tone === "correct") {
    ctx.moveTo(cx - 44, cy + 2);
    ctx.lineTo(cx - 10, cy + 36);
    ctx.lineTo(cx + 48, cy - 30);
    ctx.stroke();
  } else {
    ctx.arc(cx, cy + 4, 42, Math.PI * 1.15, Math.PI * 2.55);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(cx - 62, cy - 34);
    ctx.lineTo(cx - 18, cy - 46);
    ctx.lineTo(cx - 46, cy - 2);
    ctx.closePath();
    ctx.fill();
  }

  /* The words, wrapped to the space beside the badge. */
  const left = 285;
  const maxW = W - left - 60;
  const wrap = (text: string, font: string, lines: number): string[] => {
    ctx.font = font;
    const out: string[] = [];
    let line = "";
    for (const word of text.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > maxW && line) {
        out.push(line);
        line = word;
      } else line = next;
    }
    if (line) out.push(line);
    if (out.length > lines) {
      out.length = lines;
      out[lines - 1] = `${out[lines - 1].replace(/\s+\S*$/, "")}…`;
    }
    return out;
  };
  const titleFont = "800 88px system-ui, -apple-system, 'Noto Sans Khmer', sans-serif";
  const title = wrap(verdict.title, titleFont, 2);
  const titleH = 96;
  // The explanation shrinks to fit whole (up to 4 lines) rather than being cut off.
  let bodySize = 48;
  let body: string[] = [];
  const room = H - 90 - title.length * titleH;
  while (verdict.message) {
    body = wrap(verdict.message, `600 ${bodySize}px system-ui, -apple-system, 'Noto Sans Khmer', sans-serif`, 4);
    const fits = !body[body.length - 1].endsWith("…") && body.length * bodySize * 1.22 <= room;
    if (fits || bodySize <= 32) break;
    bodySize -= 4;
  }
  const lineH = Math.round(bodySize * 1.22);
  const total = title.length * titleH + (body.length ? 16 + body.length * lineH : 0);
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  let y = H / 2 - total / 2;
  ctx.font = titleFont;
  ctx.fillStyle = tone.deep;
  for (const line of title) {
    ctx.fillText(line, left, y);
    y += titleH;
  }
  y += 16;
  ctx.font = `600 ${bodySize}px system-ui, -apple-system, 'Noto Sans Khmer', sans-serif`;
  ctx.fillStyle = "#334155";
  for (const line of body) {
    ctx.fillText(line, left, y);
    y += lineH;
  }
}

/**
 * The 3D right/wrong moment every place shares: a thick board springs in at
 * the top of the view with the verdict on it, and a right answer also throws
 * a 3D star up over Koda and a burst of confetti that flutters down under
 * gravity. Without motion the board simply appears and nothing flies.
 */
export function createVerdictLayer(three: typeof import("three"), scene: Scene, camera: PerspectiveCamera, motion: boolean): VerdictLayer {
  if (!camera.parent) scene.add(camera);

  /* ---------- the board (follows the camera) ---------- */
  const board = new three.Group();
  board.visible = false;
  camera.add(board);
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const texture = new three.CanvasTexture(canvas);
  texture.colorSpace = three.SRGBColorSpace;
  texture.anisotropy = 4;
  const rounded = (w: number, h: number, r: number) => {
    const s = new three.Shape();
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2);
    s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r);
    s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2);
    s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, -h / 2 + r);
    s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    return s;
  };
  const slabMaterial = new three.MeshBasicMaterial({ color: TONE.correct.rim });
  const slabEdge = new three.MeshBasicMaterial({ color: TONE.correct.deep });
  const slab = new three.Mesh(
    new three.ExtrudeGeometry(rounded(1, 0.5, 0.07), { depth: 0.07, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }),
    [slabMaterial, slabEdge],
  );
  slab.position.z = -0.08;
  board.add(slab);
  const faceMaterial = new three.MeshBasicMaterial({ map: texture, transparent: true });
  const face = new three.Mesh(new three.PlaneGeometry(0.96, 0.48), faceMaterial);
  face.position.z = 0.012;
  board.add(face);
  board.renderOrder = 20;
  for (const m of [slabMaterial, slabEdge, faceMaterial]) {
    m.depthTest = false;
    m.transparent = true; // drawn after see-through things (water), so none shows over the board
    m.toneMapped = false;
  }
  slab.renderOrder = 20;
  face.renderOrder = 21;

  /* ---------- the star (in the world, over Koda) ---------- */
  const starShape = new three.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.17 : 0.4;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  starShape.closePath();
  const star = new three.Mesh(
    new three.ExtrudeGeometry(starShape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 }),
    new three.MeshStandardMaterial({ color: "#8b5cf6", emissive: "#4c1d95", emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.25, transparent: true }),
  );
  star.visible = false;
  scene.add(star);

  /* ---------- confetti (a fixed pool) ---------- */
  const paper = new three.PlaneGeometry(0.07, 0.11);
  const pieces: { mesh: Mesh; material: MeshBasicMaterial }[] = Array.from({ length: CONFETTI }, (_, i) => {
    const material = new three.MeshBasicMaterial({ color: CONFETTI_COLORS[i % CONFETTI_COLORS.length], side: three.DoubleSide, transparent: true });
    const mesh = new three.Mesh(paper, material);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, material };
  });
  let bits: ConfettiBit[] = [];

  let pop = { x: 0, v: 0 };
  let tilt = { x: 0, v: 0 };
  let target = 0;
  let clock = 0;
  let shake = -1;
  let starAt = -1;
  let starFrom: Vec3 = { x: 0, y: 0, z: 0 };
  let starScale = { x: 0, v: 0 };

  let clearSpots: readonly Vec3[] = [];
  const spot = new three.Vector3();
  const clearBand = (): ClearBand | null => {
    if (!clearSpots.length) return null;
    let top = -Infinity;
    let bottom = Infinity;
    for (const p of clearSpots) {
      const { y } = spot.set(p.x, p.y, p.z).project(camera);
      top = Math.max(top, y);
      bottom = Math.min(bottom, y);
    }
    return { top, bottom };
  };

  const place = (viewPx: number) => {
    const fit = boardFit(camera.fov, camera.aspect, DISTANCE, clearBand(), Math.min(0.35, BUTTON_PX / Math.max(1, viewPx)));
    board.position.set(0, fit.y, -DISTANCE);
    const s = fit.width * Math.max(0, pop.x);
    board.scale.set(s, s, s);
  };

  return {
    show(verdict, focus, keepClear = []) {
      clearSpots = keepClear;
      drawFace(canvas, verdict);
      texture.needsUpdate = true;
      const tone = TONE[verdict.tone];
      slabMaterial.color.set(tone.rim);
      slabEdge.color.set(tone.deep);
      board.visible = true;
      target = 1;
      clock = 0;
      if (motion) {
        pop = { x: 0, v: 9 };
        tilt = { x: verdict.tone === "correct" ? -0.35 : 0.2, v: 0 };
      } else pop = { x: 1, v: 0 };
      shake = verdict.tone === "tryAgain" && motion ? 0 : -1;
      if (verdict.tone === "correct" && motion) {
        starFrom = { x: focus.x, y: focus.y + 1.6, z: focus.z };
        starAt = 0;
        starScale = { x: 0, v: 10 };
        star.visible = true;
        bits = burstConfetti({ x: focus.x, y: focus.y + 1.2, z: focus.z }, CONFETTI);
        bits.forEach((b, i) => {
          pieces[i].mesh.visible = true;
          pieces[i].material.color.set(CONFETTI_COLORS[b.color]);
        });
      }
    },
    hide() {
      target = 0;
      if (!motion) board.visible = false;
    },
    update(dt, viewPx) {
      clock += dt;
      pop = motion ? springStep(pop, target, dt, 230, 13) : { x: target, v: 0 };
      tilt = motion ? springStep(tilt, 0, dt, 90, 7) : { x: 0, v: 0 };
      if (target === 0 && pop.x < 0.02) board.visible = false;
      board.rotation.x = tilt.x;
      board.rotation.z = shake >= 0 && shake < 0.6 ? Math.sin(shake * 28) * 0.06 * (1 - shake / 0.6) : 0;
      if (shake >= 0) shake += dt;
      place(viewPx);
      if (target === 1 && motion) board.position.y += Math.sin(clock * 2.2) * 0.015;

      if (starAt >= 0) {
        starAt += dt;
        starScale = springStep(starScale, starAt < 1.3 ? 1 : 0, dt, 200, 12);
        star.scale.setScalar(Math.max(0, starScale.x));
        star.position.set(starFrom.x, starFrom.y + starAt * 0.35, starFrom.z);
        star.rotation.y = starAt * 5;
        if (starAt > 1.8) {
          star.visible = false;
          starAt = -1;
        }
      }

      if (bits.length) {
        stepConfetti(bits, dt);
        let alive = false;
        bits.forEach((b, i) => {
          const { mesh, material } = pieces[i];
          mesh.position.set(b.x, b.y, b.z);
          mesh.rotation.set(b.angle, b.angle * 0.7, b.angle * 0.3);
          material.opacity = b.opacity;
          mesh.visible = b.opacity > 0;
          alive ||= b.opacity > 0;
        });
        if (!alive) bits = [];
      }
    },
    dispose() {
      camera.remove(board);
      scene.remove(star);
      star.geometry.dispose();
      (star.material as import("three").Material).dispose();
      slab.geometry.dispose();
      face.geometry.dispose();
      slabMaterial.dispose();
      slabEdge.dispose();
      faceMaterial.dispose();
      texture.dispose();
      for (const p of pieces) {
        scene.remove(p.mesh);
        p.material.dispose();
      }
      paper.dispose();
    },
  };
}
