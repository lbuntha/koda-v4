import type { Skill } from "../types";
import { describeSkill } from "../describe";
import manifestJson from "./manifest.json";
import lessonsJson from "./lessons.json";
import { CountPlace } from "./activities/CountPlace";
import { registerSkillVoice } from "../../lib/voiceClips";
import audioManifest from "./audio/manifest.json";
import voiceJson from "./voice.json";

/**
 * Counting Adventure: Counting's lessons in 3D, on the Math Visual Kit
 * (`kit/world3d`). Each lesson names a `place`; the child counts real things
 * there, sees the math picture, then the number. No worksheet: 3D does not print.
 */
const info = describeSkill(manifestJson, lessonsJson);

registerSkillVoice(
  audioManifest as Record<string, string>,
  import.meta.glob("./audio/**/*.{wav,mp3,ogg,m4a}", { query: "?url", import: "default", eager: true }) as Record<string, string>,
  voiceJson.groups,
  info.manifest.id,
);

export const skill: Skill = {
  ...info,
  activities: {
    count: {
      id: "count",
      name: "Count in 3D",
      defaultParams: { place: "duckPond", question: { countRange: [3, 6], questionsPerRound: 5, mode: "row" } },
      component: CountPlace,
    },
  },
};
