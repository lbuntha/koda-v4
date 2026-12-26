import { useEffect, useSyncExternalStore } from "react";
import { createThumbnailer } from "../../skills/kit/world3d/house/thumbs";
import { MALL_DOOR } from "../shop/mallFront";
import { buildParts } from "./buildParts";
import type { CityKit } from "./cityKit";
import { kodaStreet } from "./kodaStreet";
import { PLACE_LOOKS } from "./placeLooks";
import { trim } from "./program/growthThumbs";

/**
 * Pictures of the City's buildings for the map, drawn once on this phone from
 * the same models that stand in the street: no image files, works offline,
 * and a new building gets its picture for free.
 */
const pictures = new Map<string, string>();
const listeners = new Set<() => void>();
let version = 0;
let started = false;

/** Just enough of the City's kit to put up one building, standing still. */
function kitOf(three: typeof import("three")) {
  const mat: CityKit["mat"] = (color, glow = false) => new three.MeshStandardMaterial({ color, roughness: 0.78, flatShading: true, ...(glow ? { emissive: color, emissiveIntensity: 0.35 } : {}) });
  return {
    three, mat, motion: false,
    add(parent, geometry, color, x = 0, y = 0, z = 0, opts = {}) {
      const mesh = new three.Mesh(geometry, mat(color, opts.glow));
      mesh.position.set(x, y, z);
      parent.add(mesh);
      return mesh;
    },
    group(x, y, z, parent) {
      const g = new three.Group();
      g.position.set(x, y, z);
      parent?.add(g);
      return g;
    },
  } as Partial<CityKit> as CityKit;
}

async function drawAll() {
  const three = await import("three");
  const thumbs = createThumbnailer(three, 256);
  if (!thumbs) return;
  const kit = kitOf(three);
  for (const place of kodaStreet.buildings) {
    const look = PLACE_LOOKS[place.style];
    if (!look) continue;
    /* One at a time, so the 3D world behind the map keeps moving. */
    await new Promise((next) => setTimeout(next, 16));
    const shot = thumbs.shot((g) => {
      const parts = buildParts(kit, g);
      look(parts, place, { kit, g, door: { w: place.style === "market" ? MALL_DOOR : 1.2, h: 2.2 } });
      if (place.style !== "market" && place.style !== "park" && place.style !== "forest") parts.box("#c08a55", 0, 1.1, place.size.d / 2 + 0.1, 1.2, 2.2, 0.1);
      parts.done();
    });
    if (!shot) continue;
    pictures.set(place.activity, await trim(shot, 0.02));
    version += 1;
    for (const fn of listeners) fn();
  }
  thumbs.dispose();
}

/** The picture of each place that is drawn so far (a data URL). */
export function usePlaceThumbs(): ReadonlyMap<string, string> {
  useSyncExternalStore((fn) => { listeners.add(fn); return () => listeners.delete(fn); }, () => version, () => version);
  useEffect(() => {
    if (started) return;
    started = true;
    void drawAll().catch(() => {});
  }, []);
  return pictures;
}
