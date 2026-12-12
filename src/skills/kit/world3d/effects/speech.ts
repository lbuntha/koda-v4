import type { PerspectiveCamera, Scene, Sprite } from "three";
import { springStep, type Vec3 } from "../physics";

/** What Koda says over their head: a plain line, or a gentle "not yet" nudge with a title. */
export interface Speech3D {
  /** Changes for every new line, so the same words can pop again. */
  key: string;
  tone: "say" | "nudge";
  text: string;
  /** Bold first line (nudges: "Not yet"). */
  title?: string;
}

export interface SpeechLayer {
  show(speech: Speech3D): void;
  hide(): void;
  /**
   * `anchor` is where the tail points (the top of Koda's head), in the world;
   * `viewPx` the stage's width in CSS pixels. `below` hangs the bubble under
   * the anchor instead, when what the child must see is overhead.
   */
  update(dt: number, anchor: Vec3, viewPx: number, below?: boolean): void;
  dispose(): void;
}

const TONE = {
  say: { rim: "#a78bfa", title: "#5b21b6" },
  nudge: { rim: "#fb7185", title: "#be123c" },
} as const;
const FONT = "system-ui, -apple-system, 'Noto Sans Khmer', sans-serif";

/** Break text into lines that fit `maxW` on the canvas (word by word). */
export function wrapLines(measure: (s: string) => number, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (measure(next) > maxW && line) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/**
 * Where the bubble goes, in camera space one unit in front of the camera:
 * its tail on the anchor (given in screen coordinates, -1..1), but always
 * wholly on screen. Wide enough to read on a phone, never most of the view.
 */
export function bubbleBox(fovDeg: number, viewAspect: number, bubbleAspect: number, anchor: { x: number; y: number }, fill = 1, below = false) {
  const visibleH = 2 * Math.tan(((fovDeg / 2) * Math.PI) / 180);
  const visibleW = visibleH * viewAspect;
  // Phones (portrait): nearly the full width. Wide screens: a comfortable share.
  const maxW = Math.min(visibleW * (viewAspect < 1 ? 0.9 : 0.62), visibleH * 0.85);
  // Short words get a small bubble: `fill` is the share of the widest bubble the words need.
  const w = maxW * fill;
  const h = w / bubbleAspect;
  const halfW = w / visibleW; // half the width, in screen units (-1..1 spans 2)
  const tall = (2 * h) / visibleH;
  const margin = 0.03;
  const sx = Math.max(-1 + halfW + margin, Math.min(1 - halfW - margin, anchor.x));
  const sy = below
    ? Math.min(1 - margin, Math.max(-1 + tall + margin, anchor.y))
    : Math.max(-1 + margin, Math.min(1 - tall - margin, anchor.y));
  return { x: (sx * visibleW) / 2, y: (sy * visibleH) / 2, w, h, share: maxW / visibleW };
}

/**
 * Koda's speech bubble in the 3D world: a white bubble with a tail, floating
 * over Koda's head and always facing the child, that springs in. A nudge has a
 * rose rim and a bold title, so "not yet" reads as a friendly warning, not a
 * fail. Drawn over the scene so nothing hides it.
 */
export function createSpeechLayer(three: typeof import("three"), scene: Scene, camera: PerspectiveCamera, motion: boolean): SpeechLayer {
  const ndc = new three.Vector3();
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 768;
  const texture = new three.CanvasTexture(canvas);
  texture.colorSpace = three.SRGBColorSpace;
  const material = new three.SpriteMaterial({ map: texture, depthTest: false, transparent: true, toneMapped: false });
  const sprite: Sprite = new three.Sprite(material);
  sprite.center.set(0.5, 0); // the tail's tip sits on the anchor
  sprite.renderOrder = 25;
  sprite.visible = false;
  scene.add(sprite);

  let aspect = 2;
  let fill = 1;
  let current: Speech3D | null = null;
  let drawnAt = 0; // the bubble's width on screen (CSS px) the text was drawn for
  let pop = { x: 0, v: 0 };
  let target = 0;
  let under = false;

  /**
   * Draw for a bubble `px` CSS pixels wide, so the words come out at a real
   * reading size (body ~19px, title ~23px) on a phone and a laptop alike.
   */
  const draw = (speech: Speech3D, px: number) => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width;
    const k = W / Math.max(120, px);
    const body = Math.max(40, Math.min(96, 19 * k));
    const titleSize = body * 1.22;
    const lineH = body * 1.24;
    const pad = body * 0.7;
    const tone = TONE[speech.tone];
    ctx.font = `600 ${body}px ${FONT}`;
    const lines = wrapLines((s) => ctx.measureText(s).width, speech.text, W - 2 * pad - 40).slice(0, 4);
    const titleH = speech.title ? titleSize * 1.2 : 0;
    let widest = Math.max(0, ...lines.map((l) => ctx.measureText(l).width));
    if (speech.title) {
      ctx.font = `800 ${titleSize}px ${FONT}`;
      widest = Math.max(widest, ctx.measureText(speech.title).width);
      ctx.font = `600 ${body}px ${FONT}`;
    }
    // As wide as the words need (never narrower than a round bubble).
    const used = Math.min(W, Math.max(widest + 2 * pad + 40, body * 4.2));
    const tail = body * 1.1;
    const boxH = Math.min(canvas.height - tail - 12, pad * 1.6 + titleH + lines.length * lineH);
    const H = boxH + tail + 12;
    aspect = used / H;
    fill = used / W;
    ctx.clearRect(0, 0, W, canvas.height);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = tone.rim;
    ctx.lineWidth = Math.max(10, body * 0.24);
    ctx.lineJoin = "round";
    // One outline: rounded box with the tail pointing down at Koda.
    const r = Math.min(56, boxH / 2.5);
    const L = (W - used) / 2 + 10;
    const R = (W + used) / 2 - 10;
    const T = 10;
    const B = boxH;
    const tw = Math.max(36, body * 0.8);
    ctx.save();
    if (under) {
      // The same outline upside down: the tail points up.
      ctx.translate(0, H);
      ctx.scale(1, -1);
    }
    ctx.beginPath();
    ctx.moveTo(L + r, T);
    ctx.lineTo(R - r, T);
    ctx.quadraticCurveTo(R, T, R, T + r);
    ctx.lineTo(R, B - r);
    ctx.quadraticCurveTo(R, B, R - r, B);
    ctx.lineTo(W / 2 + tw, B);
    ctx.lineTo(W / 2, B + tail);
    ctx.lineTo(W / 2 - tw, B);
    ctx.lineTo(L + r, B);
    ctx.quadraticCurveTo(L, B, L, B - r);
    ctx.lineTo(L, T + r);
    ctx.quadraticCurveTo(L, T, L + r, T);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    let y = (under ? H - boxH : T) + pad * 0.8;
    if (speech.title) {
      ctx.fillStyle = tone.title;
      ctx.font = `800 ${titleSize}px ${FONT}`;
      ctx.fillText(speech.title, W / 2, y);
      y += titleH;
    }
    ctx.fillStyle = "#1e293b";
    ctx.font = `600 ${body}px ${FONT}`;
    for (const line of lines) {
      ctx.fillText(line, W / 2, y);
      y += lineH;
    }
    // Only the drawn part of the canvas is shown.
    texture.repeat.set(used / W, H / canvas.height);
    texture.offset.set((W - used) / 2 / W, 1 - H / canvas.height);
    texture.needsUpdate = true;
    drawnAt = px;
  };

  return {
    show(speech) {
      current = speech;
      drawnAt = 0; // drawn on the next frame, once the bubble's size is known
      target = 1;
      sprite.visible = true;
      pop = motion ? { x: 0.2, v: 7 } : { x: 1, v: 0 };
    },
    hide() {
      target = 0;
    },
    update(dt, anchor, viewPx, below = false) {
      if (below !== under) {
        under = below;
        sprite.center.set(0.5, below ? 1 : 0);
        drawnAt = 0;
      }
      pop = motion ? springStep(pop, target, dt, 260, 15) : { x: target, v: 0 };
      sprite.visible = pop.x > 0.02;
      if (!sprite.visible) return;
      // Sized to the screen, not the world: readable however far the camera is.
      let box = bubbleBox(camera.fov, camera.aspect, aspect, ndc.set(anchor.x, anchor.y, anchor.z).project(camera), fill, under);
      // Redraw when the screen size changes enough (rotate, fullscreen, resize).
      const px = box.share * viewPx;
      if (current && (!drawnAt || Math.abs(px - drawnAt) / drawnAt > 0.08)) {
        draw(current, px);
        box = bubbleBox(camera.fov, camera.aspect, aspect, ndc, fill, under);
      }
      const s = Math.max(0.001, pop.x);
      sprite.scale.set(box.w * s, box.h * s, 1);
      sprite.position.set(box.x, box.y, -1);
      camera.localToWorld(sprite.position);
    },
    dispose() {
      scene.remove(sprite);
      material.dispose();
      texture.dispose();
    },
  };
}
