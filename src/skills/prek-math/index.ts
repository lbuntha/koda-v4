import type { Skill } from "../types";
import { registerSkillArt } from "../../assets/svg/skillArt";
import { registerSkillVoice } from "../../lib/voiceClips";
import { describeSkill } from "../describe";
import manifestJson from "./manifest.json";
import lessonsJson from "./lessons.json";
import audioManifest from "./audio/manifest.json";
import voiceJson from "./voice.json";
import { FindSame } from "./activities/FindSame";
import { SortShapes } from "./activities/SortShapes";
import { InTheBox } from "./activities/InTheBox";
import { preKVoiceLines } from "./internal/voiceLines";
import { sameSheet, sortSheet } from "./internal/worksheet";

const info = describeSkill(manifestJson, lessonsJson);

const assets = registerSkillArt(info.manifest.id, import.meta.glob("./assets/*.svg", { query: "?raw", import: "default", eager: true }) as Record<string, string>);

registerSkillVoice(
  audioManifest as Record<string, string>,
  import.meta.glob("./audio/**/*.{wav,mp3,ogg,m4a}", { query: "?url", import: "default", eager: true }) as Record<string, string>,
  voiceJson.groups,
  info.manifest.id,
);

export const skill: Skill = {
  ...info,
  assets,
  voiceLines: preKVoiceLines,
  activities: {
    same: { id: "same", name: "Find the same one", defaultParams: { countRange: [2, 4], questionsPerRound: 3 }, component: FindSame, worksheet: sameSheet },
    sort: { id: "sort", name: "Sort the shapes", defaultParams: { countRange: [2, 4], questionsPerRound: 3 }, component: SortShapes, worksheet: sortSheet },
    // No worksheet: nothing on paper can be put in or taken out.
    place: { id: "place", name: "In and out of the box", defaultParams: { countRange: [2, 4], questionsPerRound: 3 }, component: InTheBox, worksheet: undefined },
  },
};
