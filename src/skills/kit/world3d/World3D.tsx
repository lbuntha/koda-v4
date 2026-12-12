import React, { useEffect, useRef, useState } from "react";
import type { Object3D, PerspectiveCamera, Scene } from "three";
import { useKodaAvatar } from "../../../lib/useKodaAvatar";
import { loadKodaAvatar, type KodaAvatarHandle } from "./avatar/loadAvatar";
import { supportsWebGL } from "./supportsWebGL";

/** What a place gets to build its scene with. */
export interface PlaceContext {
  three: typeof import("three");
  scene: Scene;
  camera: PerspectiveCamera;
  /** False when the child asked for reduced motion: change states instantly. */
  motion: boolean;
  avatar: KodaAvatarHandle;
  signal: AbortSignal;
}

/** A built place: what can be tapped, how it moves each frame, how it cleans up. */
export interface PlaceHandle {
  pickables(): ReadonlyMap<string, Object3D>;
  /**
   * Lets the child drag to walk the camera around this point. Yaw is limited
   * to ±`yawLimit` radians from the starting view and pitch to the given range,
   * so the things to count never leave the screen.
   */
  orbit?: { target: { x: number; y: number; z: number }; yawLimit: number; minPitch: number; maxPitch: number };
  update(dt: number, now: number): void;
  dispose(): void;
}

export type PlaceBuilder<H extends PlaceHandle> = (ctx: PlaceContext) => H;

export interface World3DProps<H extends PlaceHandle> {
  build: PlaceBuilder<H>;
  /** Accessible name of the scene. */
  label: string;
  /** Shown for good when WebGL is missing or lost. Must be fully playable. */
  fallback: React.ReactNode;
  /** Shown while three.js and the scene load. Defaults to the fallback. */
  loading?: React.ReactNode;
  onReady?(handle: H): void;
  onPick?(id: string): void;
  onLost?(): void;
}

/** A tap moves less than this; more is a drag. */
const TAP_SLOP_PX = 22;
/** A tap this close to a thing on screen picks it, so small things are easy to hit. */
const PICK_RADIUS_PX = 44;
const MAX_DPR = 1.5;
/** The screen shape every place is framed for. */
const FRAME_ASPECT = 4 / 3;

export function prefersMotion(): boolean {
  return !(typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

/**
 * The 3D stage every Math Visual Kit place renders into. three.js loads only
 * here, on demand; until it is ready, and forever when it cannot run, the
 * `fallback` is the game.
 */
export function World3D<H extends PlaceHandle>({ build, label, fallback, loading, onReady, onPick, onLost }: World3DProps<H>) {
  const host = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"loading" | "3d" | "flat">(() => (supportsWebGL() ? "loading" : "flat"));
  const avatarId = useKodaAvatar();
  const callbacks = useRef({ build, onReady, onPick, onLost });
  callbacks.current = { build, onReady, onPick, onLost };

  useEffect(() => {
    if (mode === "flat") return;
    const element = host.current;
    if (!element) return;
    const abort = new AbortController();
    const { signal } = abort;
    let frame = 0;
    let cleanup: (() => void) | undefined;
    const lose = () => {
      if (signal.aborted) return;
      abort.abort();
      cleanup?.();
      cleanup = undefined;
      setMode("flat");
      callbacks.current.onLost?.();
    };

    (async () => {
      const three = await import("three");
      if (signal.aborted) return;
      const canvas = document.createElement("canvas");
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", label);
      canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
      const renderer = new three.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
      renderer.outputColorSpace = three.SRGBColorSpace;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = three.PCFSoftShadowMap;
      const scene = new three.Scene();
      const camera = new three.PerspectiveCamera(40, 1, 0.1, 100);
      const avatar = await loadKodaAvatar(three, avatarId, signal);
      if (signal.aborted) {
        avatar.dispose();
        renderer.dispose();
        return;
      }
      const handle = callbacks.current.build({ three, scene, camera, motion: prefersMotion(), avatar, signal });
      element.appendChild(canvas);

      const baseFov = camera.fov;
      const resize = () => {
        const { width, height } = element.getBoundingClientRect();
        if (width < 1 || height < 1) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        /* A place is framed for a 4:3 screen. On a taller screen (a phone held
           upright) widen the view so the same width stays in frame: nothing to
           count may fall off the sides. */
        camera.fov =
          camera.aspect >= FRAME_ASPECT
            ? baseFov
            : (2 * Math.atan(Math.tan(((baseFov * Math.PI) / 180) / 2) * (FRAME_ASPECT / camera.aspect)) * 180) / Math.PI;
        camera.updateProjectionMatrix();
      };
      const observer = new ResizeObserver(resize);
      observer.observe(element);
      resize();

      /* Orbit: the starting view, as yaw/pitch/distance around the place's target. */
      const orbit = handle.orbit;
      const view = orbit
        ? (() => {
            const offset = camera.position.clone().sub(new three.Vector3(orbit.target.x, orbit.target.y, orbit.target.z));
            const distance = offset.length();
            return { yaw0: Math.atan2(offset.x, offset.z), yaw: Math.atan2(offset.x, offset.z), pitch: Math.asin(offset.y / distance), distance };
          })()
        : undefined;
      const placeCamera = () => {
        if (!orbit || !view) return;
        const { yaw, pitch, distance } = view;
        camera.position.set(
          orbit.target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
          orbit.target.y + Math.sin(pitch) * distance,
          orbit.target.z + Math.cos(yaw) * Math.cos(pitch) * distance,
        );
        camera.lookAt(orbit.target.x, orbit.target.y, orbit.target.z);
      };

      let down: { x: number; y: number; lastX: number; lastY: number; dragging: boolean } | undefined;
      const ray = new three.Raycaster();
      const onDown = (event: PointerEvent) => {
        down = { x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, dragging: false };
        canvas.setPointerCapture?.(event.pointerId);
      };
      const onMove = (event: PointerEvent) => {
        if (!down || !orbit || !view) return;
        if (!down.dragging && Math.hypot(event.clientX - down.x, event.clientY - down.y) > TAP_SLOP_PX) down.dragging = true;
        if (!down.dragging) return;
        const rect = canvas.getBoundingClientRect();
        view.yaw -= ((event.clientX - down.lastX) / rect.width) * Math.PI;
        view.pitch += ((event.clientY - down.lastY) / rect.height) * (Math.PI / 2);
        view.yaw = Math.min(view.yaw0 + orbit.yawLimit, Math.max(view.yaw0 - orbit.yawLimit, view.yaw));
        view.pitch = Math.min(orbit.maxPitch, Math.max(orbit.minPitch, view.pitch));
        down.lastX = event.clientX;
        down.lastY = event.clientY;
        placeCamera();
      };
      const onUp = (event: PointerEvent) => {
        const start = down;
        down = undefined;
        if (!start || start.dragging || Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP_PX) return;
        const id = pick(three, camera, ray, canvas.getBoundingClientRect(), event.clientX, event.clientY, handle.pickables());
        if (id) callbacks.current.onPick?.(id);
      };
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);
      canvas.addEventListener("pointerup", onUp);
      canvas.addEventListener("webglcontextlost", lose);

      let last = performance.now();
      const loop = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        handle.update(dt, now);
        renderer.render(scene, camera);
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
      cleanup = () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        canvas.removeEventListener("pointerdown", onDown);
        canvas.removeEventListener("pointermove", onMove);
        canvas.removeEventListener("pointerup", onUp);
        canvas.removeEventListener("webglcontextlost", lose);
        handle.dispose();
        avatar.dispose();
        renderer.dispose();
        canvas.remove();
      };
      setMode("3d");
      callbacks.current.onReady?.(handle);
    })().catch(lose);

    return () => {
      abort.abort();
      cleanup?.();
      cleanup = undefined;
    };
    // The scene is built once per mount; callbacks are read through a ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avatarId, label, mode === "flat"]);

  return (
    <div className="world3d" style={{ position: "relative", width: "100%", height: "100%" }}>
      <div ref={host} style={{ position: "absolute", inset: 0, display: mode === "3d" ? "block" : "none" }} />
      {mode === "flat" && fallback}
      {mode === "loading" && (loading ?? fallback)}
    </div>
  );
}

function pick(
  three: typeof import("three"),
  camera: PerspectiveCamera,
  ray: import("three").Raycaster,
  rect: DOMRect,
  clientX: number,
  clientY: number,
  pickables: ReadonlyMap<string, Object3D>,
): string | undefined {
  const ndc = new three.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const objects = [...pickables.values()];
  const hit = ray.intersectObjects(objects, true)[0];
  if (hit) {
    for (const [id, object] of pickables) {
      let node: Object3D | null = hit.object;
      while (node) {
        if (node === object) return id;
        node = node.parent;
      }
    }
  }
  let best: { id: string; distance: number } | undefined;
  const point = new three.Vector3();
  for (const [id, object] of pickables) {
    object.getWorldPosition(point).project(camera);
    const x = rect.left + ((point.x + 1) / 2) * rect.width;
    const y = rect.top + ((1 - point.y) / 2) * rect.height;
    const distance = Math.hypot(x - clientX, y - clientY);
    if (distance <= PICK_RADIUS_PX && (!best || distance < best.distance)) best = { id, distance };
  }
  return best?.id;
}
