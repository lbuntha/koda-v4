import type { CityLayout } from "./cityLayout";
import type { CityPlaceId } from "./activities";
import { classicV2 } from "./classicV2";

const sites: Record<CityPlaceId, [x: number, z: number, quarterTurns: number]> = {
  school: [0, -33, 0],
  library: [-14, -33, 0],
  science: [14, -33, 0],
  ai: [26, -33, 0],
  home: [-12, 33, 2],
  shop: [-19, 18, 1],
  cafe: [12, 25, 2],
  cityhall: [-19, 0, 1],
  community: [16, -6, -1],
  art: [30, -18, 0],
  funpark: [43, -18, 0],
  adventure: [27, 25, 2],
  sports: [41, 25, 2],
};

const sidewalk = (...vertices: [number, number][]) => ({
  kind: "sidewalk" as const,
  points: vertices.map(([x, z]) => ({ x, z })),
});

const treeLevels = [-28, -24, -16, -9, -3, 2, 10, 15, 21, 28];

export const classic: CityLayout = {
  ...classicV2,
  revision: 3,
  thumbnail: "/city/classic-03.svg",
  bounds: { ...classicV2.bounds, maxX: 82 },
  camera: { exitYaw: 2.7, exitZoom: 0.95, arrivalZoom: 1.1, labelRange: 34 },
  cameraBounds: { ...classicV2.cameraBounds, maxX: 82 },
  terrain: {
    ground: { ...classicV2.terrain.ground, color: "#9ace83" },
    river: classicV2.terrain.river,
    bridges: classicV2.terrain.bridges.map(bridge => ({ ...bridge, width: 4.2 })),
  },
  paths: {
    ...classicV2.paths,
    spokes: { ...classicV2.paths.spokes, width: 3 },
    streets: {
      kind: "network",
      lines: [
        sidewalk([-14, -26], [-12, -26], [0, -26], [12, -26], [14, -26], [26, -26], [48, -26]),
        sidewalk([-12, -12], [0, -12], [12, -12], [30, -12], [43, -12], [48, -12]),
        sidewalk([-5, -5], [0, -5], [5, -5]),
        sidewalk([-5, 5], [0, 5], [5, 5]),
        sidewalk([-12, 6], [0, 6], [12, 6], [27, 6], [41, 6], [48, 6], [53, 6]),
        sidewalk([-12, 18], [0, 18], [12, 18], [27, 18], [41, 18], [48, 18]),
        sidewalk([-12, 26], [0, 26]),
        sidewalk([-12, -26], [-12, -12], [-12, 0], [-12, 6], [-12, 18], [-12, 26]),
        sidewalk([0, -26], [0, -12], [0, -5]),
        sidewalk([0, 5], [0, 6], [0, 18], [0, 24], [0, 26], [0, 36]),
        sidewalk([12, -26], [12, -12], [12, -6], [12, 6], [12, 18]),
        sidewalk([48, -26], [48, -12], [48, 6], [48, 18]),
        sidewalk([-5, -5], [-5, 0], [-5, 5]),
        sidewalk([5, -5], [5, 0], [5, 5]),
        sidewalk([27, 6], [27, 18]),
        sidewalk([41, 6], [41, 18]),
      ],
    },
  },
  buildings: classicV2.buildings.map(building => {
    const [x, z, turns] = sites[building.activity];
    return {
      ...building, at: { x, z },
      entrance: { ...building.entrance, facing: turns * Math.PI / 2 },
      ...(building.activity === "shop" && {
        style: "market" as const, wall: "#ffecd4", roof: "#137c79", size: { w: 7, h: 4.6, d: 4 },
      }),
    };
  }),
  scenery: {
    ...classicV2.scenery,
    treeSeed: 81,
    town: {
      avenues: [
        { x: 9, z: -21, w: 86, d: 5 },
        { x: 21, z: 13, w: 5, d: 63 },
      ],
      lookout: { x: 74, z: 6 },
      gardens: [{ x: 34, z: -3 }, { x: 34, z: 12 }],
      treeRows: [
        ...[-9, 9].map(x => ({ x, levels: treeLevels.slice(0, 3) })),
        ...[33, 45].map(x => ({ x, levels: treeLevels.slice(4, 8) })),
        ...[50, 77].map(x => ({ x, levels: treeLevels })),
      ],
      skyline: { north: { x: -67, z: -48 }, east: { x: 99, z: -58 } },
      benches: [[-7, -7], [7, 9], [-8, 11], [50, -5], [50, 14], [74, 9]],
      signs: [[-4.4, -7], [9.6, 9], [50, -7.2], [50, 16.4]],
      playgrounds: [[-18, 10]],
      blocks: [
        [-30, -31, 12, 10, 14], [-30, -10, 12, 8, 8], [-30, 5, 11, 12, 7],
        [-29, 19, 8, 10, 5], [-28, 32, 10, 8, 6], [-21, 33, 5, 5, 4],
        [-5, 37, 5, 6, 5], [-19, 43, 7, 6, 5], [-10, 44, 8, 6, 6],
        [8, 34, 7, 6, 5], [16, 34, 7, 6, 6], [30, 35, 10, 8, 5],
        [42, 35, 10, 8, 7], [39, -33, 11, 10, 11],
      ],
    },
  },
};
