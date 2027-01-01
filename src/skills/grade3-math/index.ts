import type { Skill } from "../types";
import { describeSkill } from "../describe";
import { registerSkillVoice } from "../../lib/voiceClips";
import manifest from "./manifest.json";
import lessons from "./lessons.json";
import audio from "./audio/manifest.json";
import voice from "./voice.json";
import { Fit } from "./activities/Fit";
import { fitSheet } from "./internal/sheet";
import { voiceLines } from "./internal/voiceLines";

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
    fit: { id: "fit", name: "Does everyone fit?", defaultParams: { mode: "m09-01", questionsPerRound: 5 }, component: Fit, worksheet: fitSheet },
  },
};
