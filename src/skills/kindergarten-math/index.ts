import type { Skill } from "../types";
import { describeSkill } from "../describe";
import { registerSkillVoice } from "../../lib/voiceClips";
import manifest from "./manifest.json";
import lessons from "./lessons.json";
import audio from "./audio/manifest.json";
import voice from "./voice.json";
import { Build } from "./activities/Build";
import { Explore } from "./activities/Explore";
import { Hop } from "./activities/Hop";
import { Sort } from "./activities/Sort";
import { voiceLines } from "./internal/say";
import { buildSheet, hopSheet, tapSheet } from "./internal/worksheets";

const info = describeSkill(manifest, lessons);

registerSkillVoice(
  audio,
  import.meta.glob("./audio/**/*.m4a", { query: "?url", import: "default", eager: true }) as Record<string, string>,
  voice.groups,
  info.manifest.id,
);

export const skill: Skill = {
  ...info,
  voiceLines,
  activities: {
    explore: { id: "explore", name: "Look and tap", defaultParams: { mode: "quick", questionsPerRound: 3 }, component: Explore, worksheet: tapSheet },
    build: { id: "build", name: "Put them in", defaultParams: { mode: "make-set", questionsPerRound: 3 }, component: Build, worksheet: buildSheet },
    hop: { id: "hop", name: "Hop along the line", defaultParams: { questionsPerRound: 3 }, component: Hop, worksheet: hopSheet },
    // No worksheet: nothing on paper can be picked up and put somewhere.
    sort: { id: "sort", name: "Put it where it belongs", defaultParams: { mode: "rolls", questionsPerRound: 3 }, component: Sort, worksheet: undefined },
  },
};
