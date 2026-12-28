import type { Skill } from "../types";
import { registerSkillArt } from "../../assets/svg/skillArt";
import { registerSkillVoice } from "../../lib/voiceClips";
import { describeSkill } from "../describe";
import manifestJson from "./manifest.json";
import lessonsJson from "./lessons.json";
import audioManifest from "./audio/manifest.json";
import voiceJson from "./voice.json";
import { TapIt } from "./activities/TapIt";
import { SortIt } from "./activities/SortIt";
import { CountOut } from "./activities/CountOut";
import { PlaceIt } from "./activities/PlaceIt";
import { preKVoiceLines } from "./internal/voiceLines";
import { giveSheet, tapSheet, sortSheet } from "./internal/worksheet";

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
    tap: { id: "tap", name: "Tap the right picture", defaultParams: { mode: "same", countRange: [2, 4], questionsPerRound: 3 }, component: TapIt, worksheet: tapSheet },
    sort: { id: "sort", name: "Sort into boxes", defaultParams: { mode: "shape", countRange: [2, 4], questionsPerRound: 3 }, component: SortIt, worksheet: sortSheet },
    give: { id: "give", name: "Count out", defaultParams: { numbers: [1, 3], questionsPerRound: 3 }, component: CountOut, worksheet: giveSheet },
    // No worksheet: nothing on paper can be picked up and put somewhere.
    place: { id: "place", name: "Put it there", defaultParams: { mode: "box", countRange: [2, 4], questionsPerRound: 3 }, component: PlaceIt, worksheet: undefined },
  },
};
