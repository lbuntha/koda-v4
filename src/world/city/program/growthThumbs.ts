import { useEffect, useSyncExternalStore } from "react";
import type { GrowthModelKit } from "../../../skills/kit/world3d/props/growthModels";
import { createThumbnailer } from "../../../skills/kit/world3d/house/thumbs";
import { growthArt } from "../growthProps";

/**
 * SC13-07: 3D pictures of the growing things for the "My growing things" card,
 * drawn on this phone from the same models the City uses (kit `thumbs`), at the
 * child's stage and with the thirsty look. No image files, works offline. Drawn
 * a few at a time when the phone is idle and kept for the session.
 */
const pictures = new Map<string, string | null>();
const waiting = new Map<string, { art: string; stage: number; thirsty: boolean }>();
const listeners = new Set<() => void>();
let version = 0;
let running = false;

export const thumbKey = (art: string, stage: number, thirsty: boolean) => `${art}:${stage}:${thirsty ? 1 : 0}`;

const changed = () => {
  version += 1;
  for (const fn of listeners) fn();
};

const later = (fn: () => void) => {
  if (typeof window === "undefined") return;
  const idle = (window as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  if (idle) idle(fn, { timeout: 400 });
  else setTimeout(fn, 30);
};

function miniKit(three: typeof import("three")): GrowthModelKit {
  const mat = (color: string, glow = false) => new three.MeshStandardMaterial({
    color, roughness: 0.78, flatShading: true, ...(glow ? { emissive: color, emissiveIntensity: 0.6 } : {}),
  });
  return {
    three, mat,
    add(parent, geometry, color, x = 0, y = 0, z = 0) {
      const mesh = new three.Mesh(geometry, mat(color));
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    },
  };
}

/** Crop the empty space round the object so it fills its disc (keeps a small margin). */
export function trim(url: string, margin = 0.06): Promise<string> {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.width, h = img.height;
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(url);
        ctx.drawImage(img, 0, 0);
        const alpha = ctx.getImageData(0, 0, w, h).data;
        let x0 = w, y0 = h, x1 = -1, y1 = -1;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          if (alpha[(y * w + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        }
        if (x1 < 0) return resolve(url);
        const side = Math.max(x1 - x0, y1 - y0) * (1 + 2 * margin);
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        const out = document.createElement("canvas");
        out.width = out.height = 160;
        out.getContext("2d")?.drawImage(canvas, cx - side / 2, cy - side / 2, side, side, 0, 0, 160, 160);
        resolve(out.toDataURL("image/png"));
      } catch { resolve(url); }
    };
    img.onerror = () => resolve(url);
    img.src = url;
  });
}

async function drawWaiting() {
  if (running) return;
  running = true;
  try {
    const three = await import("three");
    const thumbs = createThumbnailer(three, 192);
    while (waiting.size) {
      const batch = [...waiting].slice(0, 2);
      await new Promise<void>((done) =>
        later(() => {
          for (const [key, { art, stage, thirsty }] of batch) {
            waiting.delete(key);
            const model = (growthArt as Partial<typeof growthArt>)[art]?.model;
            const shot = model && thumbs ? thumbs.shot(root => {
              const display = model(miniKit(three), root);
              display.show(stage, false);
              display.thirst(thirsty, false);
              root.traverse(part => {
                if (part.name === "next-stage") part.visible = false;
              });
            }) : null;
            pictures.set(key, shot);
            if (shot) void trim(shot).then(cropped => { pictures.set(key, cropped); changed(); });
          }
          changed();
          done();
        }),
      );
    }
    thumbs?.dispose();
  } finally {
    running = false;
  }
}

/** The 3D picture (a data URL), or null while it is drawn or if this phone cannot draw it. */
export function useGrowthThumb(art: string, stage: number, thirsty: boolean): string | null {
  const key = thumbKey(art, stage, thirsty);
  useSyncExternalStore(
    (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    () => version,
    () => version,
  );
  useEffect(() => {
    if (pictures.has(key) || waiting.has(key)) return;
    waiting.set(key, { art, stage, thirsty });
    void drawWaiting();
  }, [key, art, stage, thirsty]);
  return pictures.get(key) ?? null;
}
