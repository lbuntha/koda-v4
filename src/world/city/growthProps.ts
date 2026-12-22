import type { Group, Object3D } from "three";
import {
  buildHarvestCart, buildLotusBasin, buildMangoPlanter, buildWeatherStation, type GrowthModelKit,
} from "../../skills/kit/world3d/props/growthModels";
import type { CityKit } from "./cityKit";

type GrowthModel = (kit: GrowthModelKit, root: Group) => ReturnType<typeof buildMangoPlanter>;

function placeGrowth(model: GrowthModel, name: string, inset: number, front: number, radius: number) {
  return {
    model,
    radius,
    build(kit: CityKit, building: Object3D, width: number, depth: number) {
      const root = kit.group(-width / 2 + inset, 0, depth / 2 + front, building);
      root.name = name;
      return model(kit, root);
    },
  };
}

export const growthArt: Record<string, ReturnType<typeof placeGrowth>> = {
  mangoTree: placeGrowth(buildMangoPlanter, "reading-tree", .7, .83, .71),
  lotusGarden: placeGrowth(buildLotusBasin, "growth-lotusGarden", 1, .85, .87),
  fruitCart: placeGrowth(buildHarvestCart, "growth-fruitCart", 1, .85, .87),
  weatherStation: placeGrowth(buildWeatherStation, "growth-weatherStation", 1, .85, .87),
};
