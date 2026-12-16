import { useEffect, useSyncExternalStore } from "react";
import type { Group, Object3D } from "three";
import { createThumbnailer } from "../../skills/kit/world3d/house/thumbs";
import type { Motions } from "../../skills/kit/world3d/motion/motions";
import { HOME_PIECE_BY_ID, type RoomKit } from "./homeFurniture";

/**
 * Pictures of room furniture for buttons, the toy box and the Shop, drawn on
 * this phone from the pieces themselves (kit `thumbs`), a few at a time when it
 * is idle, kept for the session.
 */
const pictures = new Map<string, string | null>();
const waiting = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;
let running = false;

const changed = () => {
  version += 1;
  for (const fn of listeners) fn();
};

const later = (fn: () => void) => {
  /* The page has gone (a test ended, a tab closed): nothing to draw for. */
  if (typeof window === "undefined") return;
  const idle = (window as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
  if (idle) idle(fn, { timeout: 400 });
  else setTimeout(fn, 30);
};

async function drawWaiting() {
  if (running) return;
  running = true;
  try {
    const three = await import("three");
    const thumbs = createThumbnailer(three);
    const noMotions = { add() {}, remove() {}, hold: () => () => {}, rehome() {}, update() {} } as unknown as Motions;
    while (waiting.size) {
      const batch = [...waiting].slice(0, 3);
      await new Promise<void>((done) =>
        later(() => {
          for (const id of batch) {
            waiting.delete(id);
            const piece = HOME_PIECE_BY_ID.get(id);
            const make = (parent: Group) => {
              const kit: RoomKit = {
                three,
                motion: false,
                motions: noMotions,
                add(into: Object3D, geometry, color, x = 0, y = 0, z = 0, opts = {}) {
                  const material = new three.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.78, metalness: opts.metal ?? 0, ...(opts.glow ? { emissive: opts.glow, emissiveIntensity: 0.9 } : {}) });
                  const mesh = new three.Mesh(geometry, material);
                  mesh.position.set(x, y, z);
                  into.add(mesh);
                  return mesh;
                },
                group(x, y, z, into: Object3D = parent) {
                  const g = new three.Group();
                  g.position.set(x, y, z);
                  into.add(g);
                  return g;
                },
              };
              if (piece) parent.add(piece.build(kit).root);
            };
            pictures.set(id, piece && thumbs ? thumbs.shot(make) : null);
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

/** A piece's picture (a data URL), or null while it is drawn or if it cannot be. */
export function usePieceThumb(id: string): string | null {
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => version,
    () => version,
  );
  useEffect(() => {
    if (pictures.has(id) || waiting.has(id)) return;
    waiting.add(id);
    void drawWaiting();
  }, [id]);
  return pictures.get(id) ?? null;
}
