import type { Object3D, PerspectiveCamera } from "three";
import type { CityPlaceId } from "./places";

/** Project labels into a single glass overlay. Only place buttons intercept taps. */
export function cityLabels(three: typeof import("three"), camera: PerspectiveCamera, host?: HTMLElement, pick?: (id: string) => void) {
  const layer = document.createElement("div");
  layer.className = "city-labels";
  host?.appendChild(layer);
  const point = new three.Vector3();
  const labels = new Map<Object3D, { node: HTMLElement; friend: boolean }>();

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
    layer.appendChild(node);
    labels.set(anchor, { node, friend });
    return anchor;
  }

  function remove(anchor: Object3D) {
    labels.get(anchor)?.node.remove();
    labels.delete(anchor);
    anchor.removeFromParent();
  }

  function update() {
    const width = layer.clientWidth, height = layer.clientHeight;
    if (!width || !height) return;
    camera.updateMatrixWorld();
    const visible = [];
    for (const [anchor, { node, friend }] of labels) {
      anchor.getWorldPosition(point).project(camera);
      if (!anchor.visible || !anchor.parent?.visible || Math.abs(point.z) > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) {
        node.style.visibility = "hidden";
        continue;
      }
      visible.push({ node, friend, depth: point.z, x: (point.x + 1) * width / 2, y: (1 - point.y) * height / 2,
        w: node.offsetWidth, h: node.offsetHeight });
    }
    // Friends take priority over distant signs. Stack nearby names when they meet.
    visible.sort((a, b) => Number(b.friend) - Number(a.friend) || a.depth - b.depth);
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    for (const { node, friend, x, y, w, h } of visible) {
      const left = Math.round(Math.max(6, Math.min(width - w - 6, x - w / 2)));
      let top = Math.round(y - h / 2);
      const overlaps = () => placed.some((r) => left < r.x + r.w + 4 && left + w + 4 > r.x && top < r.y + r.h + 4 && top + h + 4 > r.y);
      if (friend) {
        for (let i = 0; i < 3 && overlaps(); i++) top -= h + 5;
      }
      if (top < 52 || top + h > height || overlaps()) {
        node.style.visibility = "hidden";
        continue;
      }
      node.style.transform = `translate3d(${left}px,${top}px,0)`;
      node.style.visibility = "visible";
      placed.push({ x: left, y: top, w, h });
    }
  }

  return { add, remove, update, dispose: () => { labels.clear(); layer.remove(); } };
}
