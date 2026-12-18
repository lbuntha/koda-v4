import type { CityLayout } from "./cityLayout";

const entrance = { facing: "plaza", stop: 1.3, waitingOffset: 0.95, rowSpacing: 1.45 } as const;
const homeEntrance = { ...entrance, waitingOffset: 1.65 };

export const classicV2: CityLayout = {
  id: "classic",
  schemaVersion: 1,
  revision: 2,
  nameKey: "world.city.classic",
  thumbnail: "/city/classic.svg",
  bounds: { minX: -70, maxX: 70, minZ: -70, maxZ: 50 },
  cameraBounds: { minX: -50, maxX: 70, minZ: -70, maxZ: 50 },
  spawns: {
    entrance: { x: 0, z: 36 },
    avenue: { x: 0, z: 24 },
    friend: { x: 2, z: 24 },
  },
  terrain: {
    ground: { x: 0, z: -10, w: 260, length: 260, color: "#8fcb67" },
    river: { x: 60, z: -10, w: 8, length: 200, bankWidth: 0.4, setback: 2.1 },
    bridges: [{
      id: "east", z: 6, overhang: 0.6, width: 2.4, railInset: 0.1,
      deckY: 0.4, thickness: 0.22, rampLength: 1.5,
    }],
  },
  paths: {
    streets: { kind: "radial" },
    plaza: { x: 0, z: 0, r: 6 },
    ring: { r: 7.5, w: 1.4, walkRadius: 4.6 },
    avenue: { width: 3.6, extension: 6 },
    spokes: { width: 2, pavingOffset: 0.3, approachOffset: 3.2 },
  },
  scenery: {
    mountains: [[-80, -120, 40, "#a7c4e0"], [-45, -125, 52, "#b6cde6"], [-12, -130, 34, "#a7c4e0"], [-110, -90, 36, "#b6cde6"]],
    towerSeed: 7,
    towerCount: 18,
    treeSeed: 42,
  },
  buildings: [
    { id: "school", activity: "school", at: { x: 0, z: -33 }, style: "school", size: { w: 10.5, h: 5.4, d: 5.1 }, wall: "#fde7c8", roof: "#8b5cf6", entrance },
    { id: "library", activity: "library", at: { x: -31.5, z: -19.5 }, style: "library", size: { w: 6.9, h: 4.2, d: 4.5 }, wall: "#fde2c4", roof: "#7c3aed", entrance },
    { id: "art", activity: "art", at: { x: -24, z: -3 }, style: "studio", size: { w: 4.5, h: 3.3, d: 3.9 }, wall: "#ffe4d6", roof: "#f97316", entrance },
    { id: "shop", activity: "shop", at: { x: -22.5, z: 12 }, style: "shop", size: { w: 5.1, h: 3.6, d: 3.9 }, wall: "#ffffff", roof: "#a78bfa", entrance },
    { id: "home", activity: "home", at: { x: -19.5, z: 28.5 }, style: "house", size: { w: 4.8, h: 3.45, d: 4.2 }, wall: "#fde9cf", roof: "#7c3aed", entrance: homeEntrance },
    { id: "adventure", activity: "adventure", at: { x: -27, z: -42 }, style: "castle", size: { w: 5.1, h: 4.5, d: 3.6 }, wall: "#f5f0ff", roof: "#8b5cf6", entrance },
    { id: "science", activity: "science", at: { x: 28.5, z: -22.5 }, style: "lab", size: { w: 6, h: 3.9, d: 4.5 }, wall: "#e0f2fe", roof: "#0ea5e9", entrance },
    { id: "ai", activity: "ai", at: { x: 42, z: -37.5 }, style: "tower", size: { w: 3.9, h: 7.5, d: 3.9 }, wall: "#dbeafe", roof: "#6366f1", entrance },
    { id: "sports", activity: "sports", at: { x: 25.5, z: -4.5 }, style: "dome", size: { w: 6, h: 3.3, d: 4.5 }, wall: "#e0e7ff", roof: "#3b82f6", entrance },
    { id: "funpark", activity: "funpark", at: { x: 45, z: -12 }, style: "park", size: { w: 6, h: 6.9, d: 3 }, wall: "#fce7f3", roof: "#ec4899", entrance },
    { id: "cafe", activity: "cafe", at: { x: 22.5, z: 12 }, style: "cafe", size: { w: 4.5, h: 3.3, d: 3.9 }, wall: "#fff1e6", roof: "#ea580c", entrance },
    { id: "community", activity: "community", at: { x: 15, z: 27 }, style: "pavilion", size: { w: 4.8, h: 3.3, d: 3.9 }, wall: "#ede9fe", roof: "#8b5cf6", entrance },
    { id: "cityhall", activity: "cityhall", at: { x: 34.5, z: 27 }, style: "hall", size: { w: 6.6, h: 4.5, d: 4.5 }, wall: "#fdf4e3", roof: "#6d28d9", entrance },
  ],
};
