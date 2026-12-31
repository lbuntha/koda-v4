import type { Skill } from "../types";
import { describeSkill } from "../describe";
import { registerSkillVoice } from "../../lib/voiceClips";
import manifest from "./manifest.json";
import lessons from "./lessons.json";
import audio from "./audio/manifest.json";
import voice from "./voice.json";
import { Add } from "./activities/Add";
import { voiceLines } from "./internal/lines";
import { addSheet } from "./internal/sheet";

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
  opensWithQuestion: true,
  activities: {
    add: { id: "add", name: "Adding mat", defaultParams: { mode: "exchange", questionsPerRound: 5 }, component: Add, worksheet: addSheet },
  },
};
