import type { KodaAvatarId } from "../../../lib/kodaAvatarIds";
import { createChase } from "./chase";
import { createFrameMeter } from "./perf";
import type { Outfit } from "../../../lib/wardrobe";
import { currentOutfit } from "./avatar/outfit";
import React, { useEffect, useRef, useState } from "react";
import type { Object3D, PerspectiveCamera, Scene } from "three";
import { useKodaAvatar } from "../../../lib/useKodaAvatar";
import { loadKodaAvatar, type KodaAvatarHandle } from "./avatar/loadAvatar";
import { createTouchRipple } from "./effects/touch";
import { supportsWebGL } from "./supportsWebGL";
import { createVerdictLayer, type Verdict3D, type VerdictLayer } from "./effects/verdict";
import { createMotions, type Motions } from "./motion/motions";
import { createReactions, type Reactions } from "./motion/reactions";
import { createGlassSpeechLayer } from "./effects/glassSpeech";
import { createSpeechLayer, type Speech3D, type SpeechLayer } from "./effects/speech";
import type { Vec3 } from "./physics";

export type { Verdict3D } from "./effects/verdict";
export type { Speech3D } from "./effects/speech";

/** What a place gets to build its scene with. */
export interface PlaceContext {
  /** Container for screen-space labels attached to scene objects. */
  host?: HTMLElement;
  /** Use the current scene pick handler for accessible overlay controls. */
  pick?(id: string): void;
  three: typeof import("three");
  scene: Scene;
  camera: PerspectiveCamera;
  /** False when the child asked for reduced motion: change states instantly. */
  motion: boolean;
  avatar: KodaAvatarHandle;
  signal: AbortSignal;
  /** Move the child's view: fly the camera to look at `target`, `zoom` times closer than the start. Needs `orbit`. */
  view: {
    /** `yaw` (optional) also swings the view round to look from that side (0 = from +z); the child's drag then turns from there. */
    flyTo(target: Vec3, zoom: number, yaw?: number, how?: FlyHow): void;
    /** Zoom the view by a factor (above 1 = closer), toward the middle of the screen: for + / − buttons. */
    zoomBy(factor: number): void;
  };
  /** Always-on motions (sway, bob, paddle…): add them; World3D runs them every frame. */
  motions: Motions;
  /** One-off reactions (hop, pop, drop, flip…): `await ctx.reactions.react(obj, { move: "hop" })`. */
  reactions: Reactions;
}

/** How a flight goes: `pitch` also tilts the view (radians), `seconds` it takes, `now`: be there at once, `chase`: end on whatever the place follows, wherever it has walked to by then. */
export interface FlyHow {
  pitch?: number;
  seconds?: number;
  now?: boolean;
  chase?: boolean;
}

/** Where the child is looking: how far zoomed in (1 = the starting view) and at what. */
export interface ViewState {
  zoom: number;
  target: Vec3;
}

/** A built place: what can be tapped, how it moves each frame, how it cleans up. */
export interface PlaceHandle {
  pickables(): ReadonlyMap<string, Object3D>;
  /**
   * A tap on open ground (nothing pickable there), at this spot on the floor:
   * e.g. walk Koda there. Return true if the place used it; World3D then calls
   * onPick("ground").
   */
  tapGround?(at: Vec3): boolean;
  /** How high the floor Koda stands on is (upstairs in a building): taps and drags land on it. Default 0. */
  floorHeight?(): number;
  /**
   * The child tapped Koda: a happy answer (a hop, a wave). Without it, Koda
   * gets a squash-and-bounce from World3D. Then World3D calls
   * onPick("koda"), unless this returns false (Koda is asleep, or busy).
   */
  tapKoda?(): boolean | void;
  /**
   * The child is dragging on Koda: turn Koda by `by` radians (a drag elsewhere
   * still turns the camera). Without it, a drag on Koda turns the camera too.
   */
  turnKoda?(by: number): void;
  /**
   * Dragging a thing (moving furniture): a press near a pickable thing asks
   * `start(id)`; true takes the drag from the camera. `move` gets the floor
   * point under the finger; `end(moved)` comes on letting go (moved false: it
   * was a tap, which then picks as usual). Optional.
   */
  dragThing?: {
    start(id: string): boolean;
    move(at: Vec3): void;
    end(moved: boolean): void;
  };
  /** Koda's body was just swapped (new character or outfit): e.g. resize a door. Optional. */
  onBodyChanged?(): void;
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
    /** Zooming out also tilts the view up by this much (radians at zoom 0): far out reads like a map. */
    lift?: number;
    /** Zoomed all the way out, look at this point (the middle of a tall building), wherever Koda is. Glides there from the starting zoom. */
    whole?: Vec3;
    /** Where a zoomed-in view may wander (the look-at point stays inside). */
    bounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
    /** The highest the camera may go (a room's ceiling): above it the view would show only the roof. */
    ceiling?: number;
  };
  /** Called whenever the child zooms, turns or flies the view. */
  onView?(view: ViewState): void;
  /**
   * The screen shape (width / height) the place is framed for; default 4:3.
   * A taller frame (a room seen on a phone held upright) lets the place fill
   * the height instead of sitting in a strip, at the cost of its sides.
   */
  frame?: number;
  update(dt: number, now: number): void;
  dispose(): void;
  /** Where the verdict's star and confetti fly from (usually Koda). Defaults to the orbit target. */
  focus?(): Vec3;
  /**
   * A point the view keeps gliding after (Koda walking through a city), or null
   * to stay put. Needs `orbit`. A drag or pinch still works; the view drifts
   * back after it once the point moves again.
   */
  follow?(): Vec3 | null;
  /** Hang Koda's bubble under this spot instead of over the head: for a place where what matters is overhead. */
  speakBelow?(): Vec3;
  /** Spots the right/wrong board must not cover: the child's proof (the counted row). */
  keepClear?(): readonly Vec3[];
}

export type PlaceBuilder<H extends PlaceHandle> = (ctx: PlaceContext) => H;

export interface World3DProps<H extends PlaceHandle> {
  outfit?: Outfit;
  previewAvatar?: KodaAvatarId;
  /** Outfit previews need accurate clothing even if a model asset fails to load. */
  requireModel?: boolean;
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
  /** Koda's words in a frosted-glass bubble. Read once, when the scene opens. */
  glassSpeech?: boolean;
  /** Stop drawing while something covers the scene (the results card), to spare the phone. */
  paused?: boolean;
  /** Draw about 20 times a second instead of 60: something else has the child's eyes for long (a book), to spare the battery. */
  quiet?: boolean;
  /** Called once if this phone draws the scene slowly (see perf.ts): offer a lighter view, don't force it. */
  onSlow?(): void;
}

/** A tap moves less than this; more is a drag. */
const TAP_SLOP_PX = 22;
/** A tap this close to a thing on screen picks it, so small things are easy to hit. */
const PICK_RADIUS_PX = 44;
/** …and this close to Koda is a tap on Koda. */
const KODA_REACH_PX = 18;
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
export function World3D<H extends PlaceHandle>({ outfit, previewAvatar, requireModel = false, build, label, fallback, loading, onReady, onPick, onLost, verdict = null, speech = null, glassSpeech = false, paused = false, quiet = false, onSlow }: World3DProps<H>) {
  const resting = useRef(paused);
  resting.current = paused;
  const seldom = useRef(quiet);
  seldom.current = quiet;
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
  const selectedAvatar = useKodaAvatar();
  const avatarId = previewAvatar ?? selectedAvatar;
  const outfitKey = Object.entries(outfit ?? {}).sort().join("|");
  /** Swaps Koda's body in the live scene; set while the scene is up. */
  const swapBody = useRef<((id: typeof avatarId, clothes?: Outfit) => Promise<void>) | undefined>(undefined);
  /** The character and clothes asked for now (a change during loading is caught up once the scene is up). */
  const wanted = useRef({ avatarId, outfit, key: `${avatarId}|${outfitKey}` });
  wanted.current = { avatarId, outfit, key: `${avatarId}|${outfitKey}` };
  const callbacks = useRef({ build, onReady, onPick, onLost, onSlow });
  callbacks.current = { build, onReady, onPick, onLost, onSlow };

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
      const builtKey = wanted.current.key;
      const first = await loadKodaAvatar(three, wanted.current.avatarId, signal, wanted.current.outfit ?? currentOutfit());
      if (signal.aborted || (requireModel && first.standIn)) {
        first.dispose();
        renderer.dispose();
        if (!signal.aborted) lose();
        return;
      }
      /*
       * Koda's body sits in a holder the place never loses: a new character or
       * outfit swaps only the body inside (no rebuilt scene, no white flash).
       * The place moves the holder; the body keeps its own pose channels.
       */
      const holder = new three.Group();
      /* Inside the holder, a wrapper that only the swap "pop" scales (places never touch it). */
      const popper = new three.Group();
      holder.add(popper);
      popper.add(first.root);
      /** 0..1 through the pop after a swap; 1 = still. */
      let pop = 1;
      let body = first;
      let lastPose: Parameters<typeof first.setPose>[0] | undefined;
      const avatar = {
        root: holder,
        setPose(pose: Parameters<typeof first.setPose>[0]) {
          lastPose = pose;
          body.setPose(pose);
        },
        dispose() {
          body.dispose();
        },
      };
      let swapping = 0;
      swapBody.current = async (id, clothes) => {
        const mine = ++swapping;
        const next = await loadKodaAvatar(three, id, signal, clothes ?? currentOutfit());
        if (signal.aborted || mine !== swapping) return next.dispose();
        if (requireModel && next.standIn) {
          next.dispose();
          return lose();
        }
        popper.remove(body.root);
        body.dispose();
        body = next;
        popper.add(next.root);
        if (lastPose) next.setPose(lastPose);
        /* The new look arrives with a soft squash-and-pop, not a snap. */
        if (prefersMotion()) pop = 0;
        handle.onBodyChanged?.();
      };
      const viewApi = { flyTo: (_target: Vec3, _zoom: number, _yaw?: number, _how?: FlyHow) => {}, zoomBy: (_factor: number) => {} };
      const motions = createMotions(prefersMotion());
      const reactions = createReactions(three, motions, prefersMotion());
      /* Touch feedback: a ring where a finger lands (none for reduced motion: the squash alone answers). */
      const touch = prefersMotion() ? createTouchRipple(three, scene) : { ripple() {}, update() {}, dispose() {} };
      const handle = callbacks.current.build({
        host: element,
        pick: (id) => callbacks.current.onPick?.(id),
        three,
        scene,
        camera,
        motion: prefersMotion(),
        avatar,
        signal,
        view: { flyTo: (target, zoom, yaw, how) => viewApi.flyTo(target, zoom, yaw, how), zoomBy: (factor) => viewApi.zoomBy(factor) },
        motions,
        reactions,
      });
      element.appendChild(canvas);
      const layer = createVerdictLayer(three, scene, camera, prefersMotion());
      const bubble = glassSpeech ? createGlassSpeechLayer(three, element, camera) : createSpeechLayer(three, scene, camera, prefersMotion());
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
      const framedFor = handle.frame ?? FRAME_ASPECT;
      const resize = () => {
        const { width, height } = element.getBoundingClientRect();
        if (width < 1 || height < 1) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        /* A place is framed for a 4:3 screen. On a taller screen (a phone held
           upright) widen the view so the same width stays in frame: nothing to
           count may fall off the sides. */
        camera.fov =
          camera.aspect >= framedFor
            ? baseFov
            : (2 * Math.atan(Math.tan(((baseFov * Math.PI) / 180) / 2) * (framedFor / camera.aspect)) * 180) / Math.PI;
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
        const { yaw, distance } = view;
        let { target } = view;
        const far = view.distance0 / (orbit.zoom?.min ?? 1);
        if (orbit.whole && distance > view.distance0 && far > view.distance0) {
          const t = Math.min(1, (distance - view.distance0) / (far - view.distance0));
          const k = t * t * (3 - 2 * t);
          target = { x: target.x + (orbit.whole.x - target.x) * k, y: target.y + (orbit.whole.y - target.y) * k, z: target.z + (orbit.whole.z - target.z) * k };
        }
        const pitch = Math.min(1.35, view.pitch + (orbit.lift ?? 0) * Math.max(0, 1 - view.distance0 / distance));
        camera.position.set(
          target.x + Math.sin(yaw) * Math.cos(pitch) * distance,
          Math.min(target.y + Math.sin(pitch) * distance, orbit.ceiling ?? Infinity),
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

      viewApi.zoomBy = (factor) => {
        const rect = canvas.getBoundingClientRect();
        zoomBy(factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
      };

      /* Fly: a smooth move of the look-at point and zoom, asked for by the place. */
      let fly: { from: { x: number; y: number; z: number; d: number; yaw: number; pitch: number }; to: { x: number; y: number; z: number; d: number; yaw: number; pitch: number }; t: number; seconds: number; chase?: boolean } | undefined;
      viewApi.flyTo = (target, zoom, yaw, how) => {
        if (!orbit || !view) return;
        const d = view.distance0 / Math.max(orbit.zoom?.min ?? 1, Math.min(orbit.zoom?.max ?? 1, zoom));
        /* Swing the short way round. */
        /* Asked again in mid-flight: what is not named still ends where it was going. */
        const toYaw = yaw === undefined ? fly?.to.yaw ?? view.yaw : view.yaw + Math.atan2(Math.sin(yaw - view.yaw), Math.cos(yaw - view.yaw));
        if (yaw !== undefined) view.yaw0 = toYaw;
        const pitch = how?.pitch ?? fly?.to.pitch ?? view.pitch;
        if (how?.now || !prefersMotion()) {
          fly = undefined;
          view.pitch = pitch;
          Object.assign(view.target, target);
          view.distance = d;
          view.yaw = toYaw;
          placeCamera();
          return;
        }
        fly = { from: { ...view.target, d: view.distance, yaw: view.yaw, pitch: view.pitch }, to: { x: target.x, y: target.y, z: target.z, d, yaw: toYaw, pitch }, t: 0, seconds: how?.seconds ?? Math.max(0.7, fly ? fly.seconds * (1 - fly.t) : 0), chase: how?.chase };
      };
      const flyStep = (dt: number) => {
        if (!fly || !view) return;
        fly.t = Math.min(1, fly.t + dt / fly.seconds);
        const e = fly.t * fly.t * (3 - 2 * fly.t);
        view.target.x = fly.from.x + (fly.to.x - fly.from.x) * e;
        view.target.y = fly.from.y + (fly.to.y - fly.from.y) * e;
        view.target.z = fly.from.z + (fly.to.z - fly.from.z) * e;
        view.distance = fly.from.d + (fly.to.d - fly.from.d) * e;
        view.yaw = fly.from.yaw + (fly.to.yaw - fly.from.yaw) * e;
        view.pitch = fly.from.pitch + (fly.to.pitch - fly.from.pitch) * e;
        if (fly.t >= 1) fly = undefined;
        placeCamera();
      };

      let down: { x: number; y: number; lastX: number; lastY: number; dragging: boolean; onKoda: boolean; thing?: boolean } | undefined;
      /* The floor (y = 0) under a point on screen. */
      const floorAt = (clientX: number, clientY: number) => {
        const rect = canvas.getBoundingClientRect();
        ray.setFromCamera(new three.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1), camera);
        return ray.ray.intersectPlane(new three.Plane(new three.Vector3(0, 1, 0), -(handle.floorHeight?.() ?? 0)), new three.Vector3()) ?? undefined;
      };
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
        /* A drag that starts on Koda turns Koda, when the place allows it. */
        let onKoda = false;
        if (handle.turnKoda && holder.visible) {
          const rect = canvas.getBoundingClientRect();
          ray.setFromCamera(new three.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1), camera);
          onKoda = ray.intersectObject(holder, true).length > 0;
        }
        /* A press on (or near: small fingers) a thing the place lets the child drag: the drag moves the thing, not the camera. */
        let thing = false;
        if (handle.dragThing && !onKoda) {
          const rect = canvas.getBoundingClientRect();
          ray.setFromCamera(new three.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1), camera);
          const id = pick(three, camera, ray, rect, event.clientX, event.clientY, handle.pickables(), handle.backdrops?.());
          thing = Boolean(id && handle.dragThing.start(id));
        }
        down = { x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, dragging: false, onKoda, thing };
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
        if (!down) return;
        if (!down.dragging && Math.hypot(event.clientX - down.x, event.clientY - down.y) > TAP_SLOP_PX) down.dragging = true;
        if (!down.dragging) return;
        if (down.thing && handle.dragThing) {
          const at = floorAt(event.clientX, event.clientY);
          if (at) handle.dragThing.move({ x: at.x, y: 0, z: at.z });
          return;
        }
        const rect = canvas.getBoundingClientRect();
        if (down.onKoda && handle.turnKoda) {
          /* Across the whole screen = one full turn. */
          handle.turnKoda(((event.clientX - down.lastX) / rect.width) * Math.PI * 2);
          down.lastX = event.clientX;
          down.lastY = event.clientY;
          return;
        }
        if (!orbit || !view) return;
        view.yaw -= ((event.clientX - down.lastX) / rect.width) * Math.PI;
        view.pitch += ((event.clientY - down.lastY) / rect.height) * (Math.PI / 2);
        view.yaw = Math.min(view.yaw0 + orbit.yawLimit, Math.max(view.yaw0 - orbit.yawLimit, view.yaw));
        view.pitch = Math.min(orbit.maxPitch, Math.max(orbit.minPitch, view.pitch));
        down.lastX = event.clientX;
        down.lastY = event.clientY;
        placeCamera();
      };
      /* Small fingers: a tap just beside Koda counts as Koda, unless it is right on something else. Leaves `ray` on the tap. */
      const nearKoda = (event: PointerEvent, rect: DOMRect) => {
        if (!handle.tapKoda) return false;
        const aim = (dx: number, dy: number) => ray.setFromCamera(new three.Vector2(((event.clientX + dx - rect.left) / rect.width) * 2 - 1, -((event.clientY + dy - rect.top) / rect.height) * 2 + 1), camera);
        const near = !ray.intersectObjects([...handle.pickables().values()], true).length && [0, 1, 2, 3, 4, 5, 6, 7].some((i) => {
          aim(Math.cos((i * Math.PI) / 4) * KODA_REACH_PX, Math.sin((i * Math.PI) / 4) * KODA_REACH_PX);
          return ray.intersectObject(holder, true).length > 0;
        });
        aim(0, 0);
        return near;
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
        if (start?.thing && handle.dragThing) {
          handle.dragThing.end(start.dragging);
          if (start.dragging) return;
        }
        if (!start || start.dragging || Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP_PX) return;
        const rect = canvas.getBoundingClientRect();
        /* Koda first: a tap on Koda is a hello, not a tap on what stands behind. */
        ray.setFromCamera(new three.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1), camera);
        if (holder.visible && (ray.intersectObject(holder, true).length || nearKoda(event, rect))) {
          if (handle.tapKoda) {
            if (handle.tapKoda() !== false) callbacks.current.onPick?.("koda");
          } else if (!reactions.busy(popper)) void reactions.react(popper, { move: "squash" });
          return;
        }
        const id = pick(three, camera, ray, rect, event.clientX, event.clientY, handle.pickables(), handle.backdrops?.());
        const level = handle.floorHeight?.() ?? 0;
        const floor = ray.ray.intersectPlane(new three.Plane(new three.Vector3(0, 1, 0), -level), new three.Vector3());
        if (id) {
          /* The tapped thing answers: a squash and bounce, and a ring at its foot. */
          const thing = handle.pickables().get(id);
          if (thing && !reactions.busy(thing)) void reactions.react(thing, { move: "squash" });
          if (thing) {
            const foot = thing.getWorldPosition(new three.Vector3());
            touch.ripple({ x: foot.x, y: level, z: foot.z });
          }
          callbacks.current.onPick?.(id);
        } else if (handle.tapGround) {
          const spot = floor;
          const went = Boolean(spot && handle.tapGround({ x: spot.x, y: level, z: spot.z }));
          if (spot) touch.ripple({ x: spot.x, y: level, z: spot.z }, went);
          if (went) callbacks.current.onPick?.("ground");
        } else if (floor) touch.ripple({ x: floor.x, y: level, z: floor.z }, false);
      };
      canvas.addEventListener("pointerdown", onDown);
      canvas.addEventListener("pointermove", onMove);
      canvas.addEventListener("pointerup", onUp);
      canvas.addEventListener("pointercancel", onUp);
      const onWheel = (event: WheelEvent) => {
        if (!orbit?.zoom) return;
        event.preventDefault();
        /* A pinch on a trackpad comes as a wheel with ctrl, in far smaller steps. */
        zoomBy(Math.exp(-event.deltaY * (event.ctrlKey ? 0.012 : 0.0022)), event.clientX, event.clientY);
      };
      canvas.addEventListener("wheel", onWheel, { passive: false });
      canvas.addEventListener("webglcontextlost", lose);

      let last = performance.now();
      const meter = createFrameMeter();
      const chase = createChase();
      const loop = (now: number) => {
        const gap = now - last;
        frame = requestAnimationFrame(loop);
        if (seldom.current && gap < 45) return;
        const dt = Math.min(0.05, gap / 1000);
        last = now;
        if (resting.current) return;
        if (!seldom.current && callbacks.current.onSlow && meter.tick(gap) === "slow") callbacks.current.onSlow();
        const follow = handle.follow?.();
        if (fly?.chase && follow) Object.assign(fly.to, { x: follow.x, y: follow.y, z: follow.z });
        const flying = Boolean(fly);
        flyStep(dt);
        if (view) {
          if (flying || down?.dragging) chase.watch(view.target, dt);
          else {
            const moving = follow ? (chase.step(view.target, follow, dt), true) : prefersMotion() && chase.coast(view.target, dt);
            if (moving) placeCamera();
            chase.mark(view.target);
          }
        }
        motions.update(dt);
        reactions.update(dt);
        touch.update(dt);
        handle.update(dt, now);
        if (body.followPet && prefersMotion()) body.followPet(dt);
        if (pop < 1) {
          pop = Math.min(1, pop + dt / 0.45);
          // Shrinks a touch, springs past full size, settles: a small elastic pop.
          const wobble = Math.sin(pop * Math.PI * 2.2) * (1 - pop) * 0.16;
          const grow = 0.86 + 0.14 * Math.min(1, pop * 3);
          popper.scale.set(grow + wobble, grow - wobble * 0.6, grow + wobble);
          if (pop === 1) popper.scale.set(1, 1, 1);
        }
        layer.update(dt, canvas.clientHeight);
        const head = verdictLayer.current?.focus() ?? { x: 0, y: 0, z: 0 };
        const under = handle.speakBelow?.();
        bubble.update(dt, under ?? { x: head.x, y: head.y + 1.55, z: head.z }, canvas.clientWidth, Boolean(under));
        renderer.render(scene, camera);
      };
      frame = requestAnimationFrame(loop);
      cleanup = () => {
        swapBody.current = undefined;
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
        touch.dispose();
        handle.dispose();
        motions.dispose();
        avatar.dispose();
        renderer.dispose();
        canvas.remove();
      };
      setMode("3d");
      callbacks.current.onReady?.(handle);
      if (wanted.current.key !== builtKey) void swapBody.current?.(wanted.current.avatarId, wanted.current.outfit);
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
  }, [label, mode === "flat", requireModel]);

  /* A new character or outfit: swap Koda's body in place (the first build already used the current one). */
  const built = useRef(`${avatarId}|${outfitKey}`);
  useEffect(() => {
    const key = `${avatarId}|${outfitKey}`;
    if (key === built.current) return;
    built.current = key;
    void swapBody.current?.(avatarId, outfit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avatarId, outfitKey]);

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
