import type { Object3D, PerspectiveCamera } from "three";
import { layoutLabels, type Rect } from "./labelLayout";
import type { CityPlaceId } from "./places";

interface Tag { node: HTMLElement; friend: boolean; w: number; h: number; shown: boolean; dx: number; dy: number }
/** Names and the controls over the scene are measured this often (ms), not every frame. */
const MEASURE = 200;

/** Project labels into a single glass overlay. Only place buttons intercept taps. Anything marked `data-world-hud` keeps its room. */
export function cityLabels(three: typeof import("three"), camera: PerspectiveCamera, host?: HTMLElement, pick?: (id: string) => void) {
  const layer = document.createElement("div");
  layer.className = "city-labels";
  host?.appendChild(layer);
  const point = new three.Vector3();
  const labels = new Map<Object3D, Tag>();
  const eye = new three.Vector3();
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let keepOut: Rect[] = [];
  let measured = -Infinity;

  function add(text: string, tone: string, height: number, destination?: CityPlaceId, small = false) {
    const friend = destination === undefined;
    const anchor = new three.Object3D();
    anchor.position.y = height;
    const node = document.createElement(destination ? "button" : "div");
    if (destination) {
      node.setAttribute("type", "button");
      node.dataset.place = destination;
      node.addEventListener("click", () => pick?.(`place:${destination}`));
    } else {
      node.setAttribute("aria-hidden", "true");
    }
    node.className = "koda-glass city-label";
    node.style.setProperty("--city-tone", tone);
    if (small || friend) node.classList.add("city-label-small");
    const name = document.createElement("bdi");
    name.textContent = text;
    node.append(name);
    node.style.visibility = "hidden";
    node.style.opacity = "0";
    layer.appendChild(node);
    labels.set(anchor, { node, friend, w: 0, h: 0, shown: false, dx: 0, dy: 0 });
    measured = -Infinity;
    return anchor;
  }

  /** What this one says just now, after the name; null: quiet again. */
  function say(anchor: Object3D, words: string | null) {
    const node = labels.get(anchor)?.node;
    if (!node) return;
    node.querySelector(".city-label-say")?.remove();
    if (words) {
      const said = document.createElement("span");
      said.className = "city-label-say";
      said.textContent = words;
      node.append(said);
    }
    measured = -Infinity;
  }

  function remove(anchor: Object3D) {
    labels.get(anchor)?.node.remove();
    labels.delete(anchor);
    anchor.removeFromParent();
  }

  function measure() {
    const origin = layer.getBoundingClientRect();
    keepOut = Array.from((layer.closest("[data-world-screen]") ?? host)?.querySelectorAll("[data-world-hud]") ?? [], (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
    }).filter((r) => r.w > 0 && r.h > 0);
    for (const tag of labels.values()) {
      tag.w = tag.node.offsetWidth;
      tag.h = tag.node.offsetHeight;
    }
  }

  function hide(tag: Tag) {
    if (!tag.shown) return;
    tag.shown = false;
    tag.node.style.visibility = "hidden";
    tag.node.style.opacity = "0";
  }

  function update() {
    const width = layer.clientWidth, height = layer.clientHeight;
    if (!width || !height) return;
    const now = performance.now();
    if (now - measured > MEASURE) {
      measured = now;
      measure();
    }
    camera.updateMatrixWorld();
    camera.getWorldPosition(eye);
    const seen = [];
    for (const [anchor, tag] of labels) {
      anchor.getWorldPosition(point);
      const distance = point.distanceTo(eye);
      point.project(camera);
      if (!anchor.visible || !anchor.parent?.visible || Math.abs(point.z) > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) {
        hide(tag);
        continue;
      }
      seen.push({ tag, friend: tag.friend, shown: tag.shown, distance, x: (point.x + 1) * width / 2, y: (1 - point.y) * height / 2, w: tag.w, h: tag.h });
    }
    const spots = layoutLabels(seen, keepOut, { w: width, h: height });
    seen.forEach(({ tag, x, y, w, h }, i) => {
      const spot = spots[i];
      if (!spot) return hide(tag);
      // Glide to a new spot beside the place; a name that just appears starts there.
      const ease = tag.shown && !still ? 0.2 : 1;
      tag.dx += (spot.x - (x - w / 2) - tag.dx) * ease;
      tag.dy += (spot.y - (y - h / 2) - tag.dy) * ease;
      tag.node.style.transform = `translate3d(${Math.round(x - w / 2 + tag.dx)}px,${Math.round(y - h / 2 + tag.dy)}px,0)`;
      if (tag.shown) return;
      tag.shown = true;
      tag.node.style.visibility = "visible";
      tag.node.style.opacity = "1";
    });
  }

  return { add, say, remove, update, dispose: () => { labels.clear(); layer.remove(); } };
}
