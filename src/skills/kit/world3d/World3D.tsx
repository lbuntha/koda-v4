import React, { useEffect, useRef, useState } from "react";
import type { Object3D, PerspectiveCamera, Scene } from "three";
import { useKodaAvatar } from "../../../lib/useKodaAvatar";
import { loadKodaAvatar, type KodaAvatarHandle } from "./avatar/loadAvatar";
import { supportsWebGL } from "./supportsWebGL";
import { createVerdictLayer, type Verdict3D, type VerdictLayer } from "./effects/verdict";
import { createMotions, type Motions } from "./motion/motions";
import { createReactions, type Reactions } from "./motion/reactions";
import { createSpeechLayer, type Speech3D, type SpeechLayer } from "./effects/speech";
import type { Vec3 } from "./physics";

export type { Verdict3D } from "./effects/verdict";
export type { Speech3D } from "./effects/speech";

/** What a place gets to build its scene with. */
export interface PlaceContext {
  three: typeof import("three");
  scene: Scene;
  camera: PerspectiveCamera;
  /** False when the child asked for reduced motion: change states instantly. */
  motion: boolean;
  avatar: KodaAvatarHandle;
  signal: AbortSignal;
  /** Move the child's view: fly the camera to look at `target`, `zoom` times closer than the start. Needs `orbit`. */
  view: { flyTo(target: Vec3, zoom: number): void };
  /** Always-on motions (sway, bob, paddle…): add them; World3D runs them every frame. */
  motions: Motions;
  /** One-off reactions (hop, pop, drop, flip…): `await ctx.reactions.react(obj, { move: "hop" })`. */
  reactions: Reactions;
}

/** Where the child is looking: how far zoomed in (1 = the starting view) and at what. */
export interface ViewState {
  zoom: number;
  target: Vec3;
}

/** A built place: what can be tapped, how it moves each frame, how it cleans up. */
export interface PlaceHandle {
  pickables(): ReadonlyMap<string, Object3D>;
  /** Big things behind the small ones (a tree behind its fruit): a tap that is close to a small thing picks that instead. */
  backdrops?(): ReadonlySet<string>;
  /**
   * Lets the child drag to walk the camera around this point. Yaw is limited
   * to ±`yawLimit` radians from the starting view and pitch to the given range,
   * so the things to count never leave the screen.
   */
  orbit?: {
    target: { x: number; y: number; z: number };
    yawLimit: number;
    minPitch: number;
    maxPitch: number;
    /** Pinch / wheel zoom, as multiples of the starting view (e.g. 0.8 out to 3 in). Absent = no zoom. */
    zoom?: { min: number; max: number };
    /** Where a zoomed-in view may wander (the look-at point stays inside). */
    bounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
  };
  /** Called whenever the child zooms, turns or flies the view. */
  onView?(view: ViewState): void;
  update(dt: number, now: number): void;
  dispose(): void;
  /** Where the verdict's star and confetti fly from (usually Koda). Defaults to the orbit target. */
  focus?(): Vec3;
  /** Hang Koda's bubble under this spot instead of over the head: for a place where what matters is overhead. */
  speakBelow?(): Vec3;
  /** Spots the right/wrong board must not cover: the child's proof (the counted row). */
  keepClear?(): readonly Vec3[];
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
  /** Right / try again, shown in 3D in the scene (board, star, confetti). null hides it. */
  verdict?: Verdict3D | null;
  /** What Koda says, in a 3D bubble over their head (lines and "not yet" nudges). null hides it. */
  speech?: Speech3D | null;
  /** Stop drawing while something covers the scene (the results card), to spare the phone. */
  paused?: boolean;
}

/** A tap moves less than this; more is a drag. */
const TAP_SLOP_PX = 22;
/** A tap this close to a thing on screen picks it, so small things are easy to hit. */
const PICK_RADIUS_PX = 44;
/** Closer than that when the tap is on a backdrop: the rest of the tree stays free to be tapped itself. */
const PICK_OVER_BACKDROP_PX = 24;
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
export function World3D<H extends PlaceHandle>({ build, label, fallback, loading, onReady, onPick, onLost, verdict = null, speech = null, paused = false }: World3DProps<H>) {
  const resting = useRef(paused);
  resting.current = paused;
  const speechLayer = useRef<SpeechLayer | null>(null);
  const latestSpeech = useRef<Speech3D | null>(speech);
  // The verdict board speaks for Koda: no bubble beside it saying the same words.
  const spoken = verdict ? null : speech;
  latestSpeech.current = spoken;
  useEffect(() => {
    if (!speechLayer.current) return;
    if (spoken) speechLayer.current.show(spoken);
    else speechLayer.current.hide();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spoken?.key]);
  const verdictLayer = useRef<{ layer: VerdictLayer; focus: () => Vec3; keepClear: () => readonly Vec3[] } | null>(null);
  const latestVerdict = useRef<Verdict3D | null>(verdict);
  latestVerdict.current = verdict;
  const showVerdict = (v: Verdict3D | null) => {
    const v3 = verdictLayer.current;
    if (!v3) return;
    if (v) v3.layer.show(v, v3.focus(), v3.keepClear());
    else v3.layer.hide();
  };
  useEffect(() => {
    showVerdict(verdict);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verdict?.key]);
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
      const viewApi = { flyTo: (_target: Vec3, _zoom: number) => {} };
      const motions = createMotions(prefersMotion());
      const reactions = createReactions(three, motions, prefersMotion());
      const handle = callbacks.current.build({
        three,
        scene,
        camera,
        motion: prefersMotion(),
        avatar,
        signal,
        view: { flyTo: (target, zoom) => viewApi.flyTo(target, zoom) },
        motions,
        reactions,
      });
      element.appendChild(canvas);
      const layer = createVerdictLayer(three, scene, camera, prefersMotion());
      const bubble = createSpeechLayer(three, scene, camera, prefersMotion());
      speechLayer.current = bubble;
      verdictLayer.current = {
        layer,
        keepClear: () => handle.keepClear?.() ?? [],
        focus: () => {
          if (handle.focus) return handle.focus();
          if (avatar.root.parent) {
            const p = avatar.root.getWorldPosition(new three.Vector3());
            return { x: p.x, y: p.y, z: p.z };
          }
          return handle.orbit?.target ?? { x: 0, y: 0, z: 0 };
        },
      };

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
            return {
              yaw0: Math.atan2(offset.x, offset.z),
              yaw: Math.atan2(offset.x, offset.z),
              pitch: Math.asin(offset.y / distance),
              distance,
              distance0: distance,
              target: { ...orbit.target },
            };
          })()
        : undefined;
      const clampView = () => {
        if (!orbit || !view) return;
        const z = orbit.zoom;
        if (z) view.distance = Math.min(view.distance0 / z.min, Math.max(view.distance0 / z.max, view.distance));
        const b = orbit.bounds;
        if (b) {
          view.target.x = Math.min(b.maxX, Math.max(b.minX, view.target.x));
          view.target.z = Math.min(b.maxZ, Math.max(b.minZ, view.target.z));
        }
      };
      const placeCamera = () => {
        if (!orbit || !view) return;
        clampView();
        const { yaw, pitch, distance, target } = view;
        camera.position.set(
          target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
          target.y + Math.sin(pitch) * distance,
          target.z + Math.cos(yaw) * Math.cos(pitch) * distance,
        );
        camera.lookAt(target.x, target.y, target.z);
        handle.onView?.({ zoom: view.distance0 / view.distance, target: { ...target } });
      };

      const ray = new three.Raycaster();
      /* Zoom toward a point on screen: the spot under the fingers stays under them. */
      const groundAt = (clientX: number, clientY: number) => {
        if (!view) return undefined;
        const rect = canvas.getBoundingClientRect();
        ray.setFromCamera(new three.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1), camera);
        const hit = new three.Vector3();
        return ray.ray.intersectPlane(new three.Plane(new three.Vector3(0, 1, 0), -view.target.y), hit) ? hit : undefined;
      };
      const zoomBy = (factor: number, clientX: number, clientY: number) => {
        if (!orbit?.zoom || !view) return;
        fly = undefined;
        const before = view.distance;
        view.distance /= factor;
        clampView();
        const k = 1 - view.distance / before;
        const p = groundAt(clientX, clientY);
        if (p && orbit.bounds) {
          view.target.x += (p.x - view.target.x) * k;
          view.target.z += (p.z - view.target.z) * k;
        }
        placeCamera();
      };

      /* Fly: a smooth move of the look-at point and zoom, asked for by the place. */
      let fly: { from: { x: number; y: number; z: number; d: number }; to: { x: number; y: number; z: number; d: number }; t: number } | undefined;
      viewApi.flyTo = (target, zoom) => {
        if (!orbit || !view) return;
        const d = view.distance0 / Math.max(orbit.zoom?.min ?? 1, Math.min(orbit.zoom?.max ?? 1, zoom));
        fly = { from: { ...view.target, d: view.distance }, to: { x: target.x, y: target.y, z: target.z, d }, t: 0 };
      };
      const flyStep = (dt: number) => {
        if (!fly || !view) return;
        fly.t = Math.min(1, fly.t + dt / 0.7);
        const e = fly.t * fly.t * (3 - 2 * fly.t);
        view.target.x = fly.from.x + (fly.to.x - fly.from.x) * e;
        view.target.y = fly.from.y + (fly.to.y - fly.from.y) * e;
        view.target.z = fly.from.z + (fly.to.z - fly.from.z) * e;
        view.distance = fly.from.d + (fly.to.d - fly.from.d) * e;
        if (fly.t >= 1) fly = undefined;
        placeCamera();
      };

      let down: { x: number; y: number; lastX: number; lastY: number; dragging: boolean } | undefined;
      /* Two fingers on the screen = pinch to zoom (never a tap, never a turn). */
      const fingers = new Map<number, { x: number; y: number }>();
      let pinch: number | undefined;
      const onDown = (event: PointerEvent) => {
        fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (fingers.size === 2) {
          const [a, b] = [...fingers.values()];
          pinch = Math.hypot(a.x - b.x, a.y - b.y);
          down = undefined;
          return;
        }
        down = { x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, dragging: false };
        canvas.setPointerCapture?.(event.pointerId);
      };
      const onMove = (event: PointerEvent) => {
        if (fingers.has(event.pointerId)) fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pinch !== undefined && fingers.size === 2) {
          const [a, b] = [...fingers.values()];
          const now = Math.hypot(a.x - b.x, a.y - b.y);
          if (now > 0 && pinch > 0) zoomBy(now / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2);
          pinch = now;
          return;
        }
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
        fingers.delete(event.pointerId);
        if (pinch !== undefined) {
          if (fingers.size < 2) pinch = undefined;
          down = undefined;
          return;
        }
        const start = down;
        down = undefined;
        if (!start || start.dragging || Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP_PX) return;
        const id = pick(three, camera, ray, canvas.getBoundingClientRect(), event.clientX, event.clientY, handle.pickables(), handle.backdrops?.());
        if (id) callbacks.current.onPick?.(id);
      };
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);
      canvas.addEventListener("pointerup", onUp);
      canvas.addEventListener("pointercancel", onUp);
      const onWheel = (event: WheelEvent) => {
        if (!orbit?.zoom) return;
        event.preventDefault();
        zoomBy(Math.exp(-event.deltaY * 0.0015), event.clientX, event.clientY);
      };
      canvas.addEventListener("wheel", onWheel, { passive: false });
      canvas.addEventListener("webglcontextlost", lose);

      let last = performance.now();
      const loop = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        frame = requestAnimationFrame(loop);
        if (resting.current) return;
        flyStep(dt);
        motions.update(dt);
        reactions.update(dt);
        handle.update(dt, now);
        layer.update(dt, canvas.clientHeight);
        const head = verdictLayer.current?.focus() ?? { x: 0, y: 0, z: 0 };
        const under = handle.speakBelow?.();
        bubble.update(dt, under ?? { x: head.x, y: head.y + 1.55, z: head.z }, canvas.clientWidth, Boolean(under));
        renderer.render(scene, camera);
      };
      frame = requestAnimationFrame(loop);
      cleanup = () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        canvas.removeEventListener("pointerdown", onDown);
        canvas.removeEventListener("pointermove", onMove);
        canvas.removeEventListener("pointerup", onUp);
        canvas.removeEventListener("pointercancel", onUp);
        canvas.removeEventListener("wheel", onWheel);
        canvas.removeEventListener("webglcontextlost", lose);
        verdictLayer.current = null;
        speechLayer.current = null;
        bubble.dispose();
        layer.dispose();
        reactions.dispose();
        handle.dispose();
        motions.dispose();
        avatar.dispose();
        renderer.dispose();
        canvas.remove();
      };
      setMode("3d");
      callbacks.current.onReady?.(handle);
      showVerdict(latestVerdict.current);
      if (latestSpeech.current) bubble.show(latestSpeech.current);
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
  backdrops?: ReadonlySet<string>,
): string | undefined {
  const ndc = new three.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const objects = [...pickables.values()];
  const hit = ray.intersectObjects(objects, true)[0];
  let behind: string | undefined;
  if (hit) {
    for (const [id, object] of pickables) {
      let node: Object3D | null = hit.object;
      while (node) {
        if (node === object) {
          if (!backdrops?.has(id)) return id;
          behind = id;
        }
        node = node.parent;
      }
    }
  }
  let best: { id: string; distance: number } | undefined;
  const point = new three.Vector3();
  for (const [id, object] of pickables) {
    if (backdrops?.has(id)) continue;
    object.getWorldPosition(point).project(camera);
    const x = rect.left + ((point.x + 1) / 2) * rect.width;
    const y = rect.top + ((1 - point.y) / 2) * rect.height;
    const distance = Math.hypot(x - clientX, y - clientY);
    if (distance <= (behind ? PICK_OVER_BACKDROP_PX : PICK_RADIUS_PX) && (!best || distance < best.distance)) best = { id, distance };
  }
  return best?.id ?? behind;
}
