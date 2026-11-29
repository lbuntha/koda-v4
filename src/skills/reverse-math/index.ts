import type { Skill } from "../types";
import { describeSkill } from "../describe";
import manifestJson from "./manifest.json";
import lessonsJson from "./lessons.json";
import { ReverseMath } from "./activities/ReverseMath";
import { registerSkillVoice } from "../../lib/voiceClips";
import audioManifest from "./audio/manifest.json";

/**
 * Reverse Math — start at the end and work back.
 *
 * One screen, two activities: `machine` (a number machine, an equation, or a
 * puzzle built from words) and `story` (a story drawn as a timeline). Both
 * undo a chain of steps; lessons are specs, and every play draws new numbers.
 */
const info = describeSkill(manifestJson, lessonsJson);

registerSkillVoice(
  audioManifest as Record<string, string>,
  import.meta.glob("./audio/**/*.{wav,mp3,ogg,m4a}", { query: "?url", import: "default", eager: true }) as Record<string, string>,
  {},
  info.manifest.id,
);

export const skill: Skill = {
  ...info,
  assets: [],
  activities: {
    machine: {
      id: "machine",
      name: "Number Machine",
      defaultParams: { mode: "undo", chain: { ops: ["+"], steps: [1, 1], start: [1, 9], max: 10 }, questionsPerRound: 6 },
      component: ReverseMath,
      worksheet: undefined,
    },
    story: {
      id: "story",
      name: "Backwards Story",
      defaultParams: { mode: "story", story: "start", chain: { ops: ["+", "-"], steps: [1, 1], start: [3, 15], max: 20, operand: [1, 9] }, questionsPerRound: 6 },
      component: ReverseMath,
      worksheet: undefined,
    },
  },
};
