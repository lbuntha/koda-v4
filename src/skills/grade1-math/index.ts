import type { Skill } from "../types";
import { describeSkill } from "../describe";
import { registerSkillVoice } from "../../lib/voiceClips";
import manifest from "./manifest.json";
import lessons from "./lessons.json";
import audio from "./audio/manifest.json";
import voice from "./voice.json";
import { Board } from "./activities/Board";
import { Tens } from "./activities/Tens";
import { boardSheet } from "./internal/sheet";
import { voiceLines } from "./internal/spoken";
import { tensSheet } from "./internal/worksheets";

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
    board: { id: "board", name: "Math board", defaultParams: { mode: "recount", questionsPerRound: 3 }, component: Board, worksheet: boardSheet },
    tens: { id: "tens", name: "Tens and ones", defaultParams: { mode: "pack", questionsPerRound: 3 }, component: Tens, worksheet: tensSheet },
  },
};
