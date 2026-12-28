import type { Skill } from "../types";
import { describeSkill } from "../describe";
import manifest from "./manifest.json";
import lessons from "./lessons.json";
import { CubePlay } from "./CubePlay";
import { Challenge } from "./activities/Challenge";
import { registerSkillVoice } from "../../lib/voiceClips";
import clips from "./audio/manifest.json";
import voice from "./voice.json";
import { cubeVoiceLines } from "./internal/voiceLines";

registerSkillVoice(clips, import.meta.glob("./audio/**/*.{wav,mp3,ogg,m4a}", {
  query: "?url", import: "default", eager: true,
}) as Record<string,string>, voice.groups, manifest.id);

export const skill: Skill = {
  ...describeSkill(manifest, lessons),
  assets: [],
  voiceLines: cubeVoiceLines,
  activities: {
    challenge: {
      id: "challenge", name: "Cube Academy", component: Challenge,
      defaultParams: { mode: "free", depth: 25 },
      worksheet: undefined,
    },
    twist: {
      id: "twist", name: "3D Cube Play", component: CubePlay,
      defaultParams: { depth: 1, questionsPerRound: 3 },
      worksheet: undefined,
    },
  },
};
