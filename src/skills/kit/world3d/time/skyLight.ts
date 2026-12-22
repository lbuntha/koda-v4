import type * as THREE from "three";
import { dayPhase, PHASE_RULES, type DayPhase, type PhaseRules } from "./clock";

/**
 * SC10-01 · A 3D place's sky and light by time of day. A kit tool: the City
 * uses it first; Home or any other place passes its own lights and looks.
 *
 * The phase comes from the phone's clock (rule-based, offline). A change of
 * phase blends over a few seconds; with reduced motion it switches at once.
 * It only changes how the place looks: nothing here blocks a walk or a door.
 */

export interface SkyLook {
  sky: string;
  fog: string;
  hemiSky: string;
  hemiGround: string;
  hemi: number;
  sunColor: string;
  sun: number;
  /** 0 = lamps off … 1 = lamps fully lit. */
  glow: number;
  /** 0 = no stars … 1 = all stars out. */
  stars: number;
}

/** No yellow (house rule): violets, sky blues and indigo. */
export const SKY_LOOKS: Record<DayPhase, SkyLook> = {
  morning: { sky: "#cfe8fb", fog: "#e0effb", hemiSky: "#fff7f0", hemiGround: "#dfe9cf", hemi: 1.5, sunColor: "#ffeef2", sun: 1.6, glow: 0, stars: 0 },
  day: { sky: "#bde4fb", fog: "#d6ecfb", hemiSky: "#fffbf5", hemiGround: "#dfe9cf", hemi: 1.65, sunColor: "#fff4e2", sun: 2, glow: 0, stars: 0 },
  evening: { sky: "#c4b5fd", fog: "#d8ccfb", hemiSky: "#fbe4f0", hemiGround: "#c9d6c0", hemi: 1.2, sunColor: "#fbcfe8", sun: 1, glow: 0.8, stars: 0.2 },
  night: { sky: "#1e1b4b", fog: "#2a2660", hemiSky: "#a5b4fc", hemiGround: "#334155", hemi: 0.7, sunColor: "#c7d2fe", sun: 0.35, glow: 1, stars: 1 },
};

const BLEND_SECONDS = 2.5;
const CHECK_SECONDS = 30;
const STAR_COUNT = 160;

export interface SkyLightOptions {
  scene: THREE.Scene;
  hemi: THREE.HemisphereLight;
  sun: THREE.DirectionalLight;
  /** Glowing materials (lamp bulbs) brightened at night. */
  lamps?: readonly THREE.MeshStandardMaterial[];
  /** Where to hang the stars; none = no stars. */
  starsParent?: THREE.Object3D;
  motion: boolean;
  looks?: Record<DayPhase, SkyLook>;
  rules?: PhaseRules;
  /** The phone's clock; tests pass their own. */
  now?: () => Date;
  /** Hold one phase (a preview or a test) instead of following the clock. */
  fixed?: DayPhase;
  onPhase?(phase: DayPhase): void;
}

export interface SkyLight {
  phase(): DayPhase;
  update(dt: number): void;
  dispose(): void;
}

export function createSkyLight(three: typeof THREE, o: SkyLightOptions): SkyLight {
  const looks = o.looks ?? SKY_LOOKS;
  const clock = () => o.fixed ?? dayPhase((o.now ?? (() => new Date()))(), o.rules ?? PHASE_RULES);
  const lampBase = (o.lamps ?? []).map((m) => m.emissiveIntensity);

  const background = new three.Color();
  if (!(o.scene.background instanceof three.Color)) o.scene.background = background;
  const sky = o.scene.background as THREE.Color;
  const fog = o.scene.fog instanceof three.Fog ? o.scene.fog : null;

  let stars: THREE.Points | null = null;
  if (o.starsParent) {
    const at = new Float32Array(STAR_COUNT * 3);
    /* A fixed pattern (no Math.random), so every phone sees the same sky. */
    for (let i = 0; i < STAR_COUNT; i++) {
      const a = i * 2.399963, up = 0.25 + ((i * 0.618034) % 1) * 0.7;
      at.set([Math.cos(a) * 150 * Math.sqrt(1 - up * up), 150 * up, Math.sin(a) * 150 * Math.sqrt(1 - up * up)], i * 3);
    }
    const geometry = new three.BufferGeometry();
    geometry.setAttribute("position", new three.BufferAttribute(at, 3));
    stars = new three.Points(geometry, new three.PointsMaterial({ color: "#ffffff", size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false }));
    stars.name = "sky-stars";
    stars.visible = false;
    o.starsParent.add(stars);
  }

  const from = new three.Color(), to = new three.Color();
  const paint = (a: SkyLook, b: SkyLook, t: number) => {
    const mix = (x: number, y: number) => x + (y - x) * t;
    sky.copy(from.set(a.sky)).lerp(to.set(b.sky), t);
    fog?.color.copy(from.set(a.fog)).lerp(to.set(b.fog), t);
    o.hemi.color.copy(from.set(a.hemiSky)).lerp(to.set(b.hemiSky), t);
    o.hemi.groundColor.copy(from.set(a.hemiGround)).lerp(to.set(b.hemiGround), t);
    o.hemi.intensity = mix(a.hemi, b.hemi);
    o.sun.color.copy(from.set(a.sunColor)).lerp(to.set(b.sunColor), t);
    o.sun.intensity = mix(a.sun, b.sun);
    const glow = mix(a.glow, b.glow);
    (o.lamps ?? []).forEach((m, i) => { m.emissiveIntensity = lampBase[i] + glow * 1.4; });
    if (stars) {
      const opacity = mix(a.stars, b.stars);
      (stars.material as THREE.PointsMaterial).opacity = opacity;
      stars.visible = opacity > 0.01;
    }
  };

  let phase = clock();
  let was = looks[phase];
  let blend = 1;
  let sinceCheck = 0;
  paint(was, was, 1);
  o.onPhase?.(phase);

  return {
    phase: () => phase,
    update(dt) {
      sinceCheck += dt;
      if (sinceCheck >= CHECK_SECONDS || o.fixed) {
        sinceCheck = 0;
        const next = clock();
        if (next !== phase) {
          /* Start from what is on screen now, even mid-blend. */
          const t = blend;
          const shown = looks[phase];
          was = Object.fromEntries(Object.entries(was).map(([k, v]) =>
            [k, typeof v === "number" ? v + ((shown[k as keyof SkyLook] as number) - v) * t : t < 0.5 ? v : shown[k as keyof SkyLook]])) as unknown as SkyLook;
          phase = next;
          blend = o.motion ? 0 : 1;
          o.onPhase?.(phase);
          /* The blend starts from the next frame, not with the time already spent. */
          paint(was, looks[phase], blend);
          return;
        }
      }
      if (blend < 1) blend = Math.min(1, blend + dt / BLEND_SECONDS);
      paint(was, looks[phase], blend);
    },
    dispose() {
      if (stars) {
        stars.removeFromParent();
        stars.geometry.dispose();
        (stars.material as THREE.Material).dispose();
      }
    },
  };
}
