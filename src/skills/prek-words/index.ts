import type { Skill } from "../types";
import { registerSkillArt } from "../../assets/svg/skillArt";
import { registerSkillVoice } from "../../lib/voiceClips";
import { describeSkill } from "../describe";
import { tapSheetFor } from "../kit/early/tapSheet";
import manifestJson from "./manifest.json";
import lessonsJson from "./lessons.json";
import audioManifest from "./audio/manifest.json";
import voiceJson from "./voice.json";
import { TapWord } from "./activities/TapWord";
import { SortWord } from "./activities/SortWord";
import { tapQuestion } from "./internal/questions";
import { mergedSetup, type WordParams } from "./internal/setup";
import { tWords } from "./internal/i18n";
import { words } from "./internal/say";
import { wordVoiceLines } from "./internal/voiceLines";
import { AnyArt, isWide } from "./internal/WordArt";

const info = describeSkill(manifestJson, lessonsJson);

const assets = registerSkillArt(info.manifest.id, import.meta.glob("./assets/*.svg", { query: "?raw", import: "default", eager: true }) as Record<string, string>);

registerSkillVoice(
  audioManifest as Record<string, string>,
  import.meta.glob("./audio/**/*.{wav,mp3,ogg,m4a}", { query: "?url", import: "default", eager: true }) as Record<string, string>,
  voiceJson.groups,
  info.manifest.id,
);

const worksheet = tapSheetFor((params: WordParams, index) => tapQuestion(mergedSetup(params), index), { text: words, ring: () => tWords("paper.ring"), Art: AnyArt, isWide });

export const skill: Skill = {
  ...info,
  assets,
  voiceLines: wordVoiceLines,
  activities: {
    tap: { id: "tap", name: "Tap the right one", defaultParams: { mode: "name", countRange: [2, 4], questionsPerRound: 3 }, component: TapWord, worksheet },
    // No worksheet: sorting needs hands, not a pencil.
    sort: { id: "sort", name: "Sort into boxes", defaultParams: { mode: "claps", countRange: [2, 4], questionsPerRound: 3 }, component: SortWord, worksheet: undefined },
  },
};
