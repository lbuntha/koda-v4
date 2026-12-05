import { describeSkill } from "../describe";
import type { Skill } from "../types";
import { AreaRound } from "./activities/AreaRound";
import { TangramRound } from "./activities/TangramRound";
import manifest from "./manifest.json";
import lessons from "./lessons.json";

export const skill: Skill = {
  ...describeSkill(manifest, lessons),
  assets: [],
  activities: {
    area: { id: "area", name: "Tangram Area", defaultParams: { tasks: ["mediumCount"] }, component: AreaRound },
    board: {
      id: "board",
      name: "Tangram Board",
      defaultParams: { puzzles: ["square"], guided: true },
      component: TangramRound,
    },
  },
};
