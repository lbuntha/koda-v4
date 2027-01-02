import type { PerspectiveCamera } from "three";
import type { SpeechLayer } from "./speech";

/** Room kept free at the stage's edges, in CSS pixels. */
const EDGE = 10;
/** Room for the round buttons at the top of the stage. */
const TOP = 64;

/**
 * Where the bubble's tail ends, in CSS pixels from the stage's top left: on the
 * anchor (given in screen coordinates, -1..1), with the whole bubble in view.
 */
export function glassSpot(stage: { w: number; h: number }, bubble: { w: number; h: number }, anchor: { x: number; y: number }, below = false): { x: number; y: number } {
  const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(Math.max(low, high), n));
  const x = ((anchor.x + 1) / 2) * stage.w;
  const y = ((1 - anchor.y) / 2) * stage.h;
  return {
    x: clamp(x, bubble.w / 2 + EDGE, stage.w - bubble.w / 2 - EDGE),
    y: below ? clamp(y, TOP, stage.h - bubble.h - EDGE) : clamp(y, bubble.h + TOP, stage.h - EDGE),
  };
}

/**
 * Koda's words in frosted glass, like the other glass pop-ups: a real element
 * over the scene (a drawn sprite cannot blur what is behind it) that follows
 * Koda's head. Same interface as `createSpeechLayer`. Screen readers get the
 * words from the activity, so it is hidden from them.
 */
export function createGlassSpeechLayer(three: typeof import("three"), host: HTMLElement, camera: PerspectiveCamera): SpeechLayer {
  const ndc = new three.Vector3();
  const root = document.createElement("div");
  root.setAttribute("aria-hidden", "true");
  root.style.cssText = "position:absolute;left:0;top:0;z-index:5;pointer-events:none;width:max-content;max-width:min(20rem,calc(100% - 20px));display:none";
  host.appendChild(root);
  let under = false;

  const dot = (size: string) => {
    const el = document.createElement("span");
    el.className = `koda-thought koda-glass-strong mx-auto mt-1 block rounded-full ${size}`;
    return el;
  };

  return {
    show(speech) {
      const card = document.createElement("div");
      card.className = "koda-thought koda-glass-strong rounded-[1.75rem] px-5 py-3 text-center";
      if (speech.title) {
        const title = document.createElement("p");
        title.className = "text-xl font-black leading-tight text-violet-900";
        title.textContent = speech.title;
        card.appendChild(title);
      }
      const text = document.createElement("p");
      text.className = "text-lg font-bold leading-snug text-slate-900";
      text.textContent = speech.text;
      card.appendChild(text);
      // A fresh element for every line, so it pops in again.
      root.replaceChildren(card, dot("size-3.5"), dot("size-2"));
      root.style.display = "";
    },
    hide() {
      root.style.display = "none";
    },
    update(_dt, anchor, viewPx, below = false) {
      if (root.style.display === "none") return;
      if (below !== under) {
        under = below;
        root.style.display = "flex";
        root.style.flexDirection = below ? "column-reverse" : "column";
      }
      ndc.set(anchor.x, anchor.y, anchor.z).project(camera);
      const size = { w: root.offsetWidth, h: root.offsetHeight };
      const spot = glassSpot({ w: viewPx, h: host.clientHeight }, size, ndc, below);
      root.style.transform = `translate(${Math.round(spot.x - size.w / 2)}px, ${Math.round(below ? spot.y : spot.y - size.h)}px)`;
    },
    dispose() {
      root.remove();
    },
  };
}
