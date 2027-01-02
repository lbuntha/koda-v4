import type { Skill } from "../types";
import { describeSkill } from "../describe";
import manifestJson from "./manifest.json";
import lessonsJson from "./lessons.json";
import { HiddenHunt } from "./activities/HiddenHunt";
import { BigExplore } from "./activities/BigExplore";
import { registerSkillArt } from "../../assets/svg/skillArt";
import { registerSkillVoice } from "../../lib/voiceClips";
import audioManifest from "./audio/manifest.json";
import voiceJson from "./voice.json";

/**
 * Hide and Seek: animals hide in a real place with a small part showing, and
 * the child looks closely to find them. The engines are `kit/world3d/hunt` (one
 * scene) and `kit/world3d/explore` (a big place to walk in); this folder adds the places, the lessons and the words. The id stays
 * `observation`, so progress, the course and Skill Studio keep their links.
 */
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
  activities: {
    "hidden-hunt": {
      id: "hidden-hunt",
      name: "Hide and Seek",
      defaultParams: { question: { steps: [{ find: 2, show: "easy" }, { find: 3, show: "easy" }] } },
      component: HiddenHunt,
    },
    "big-explore": {
      id: "big-explore",
      name: "Big Adventure",
      defaultParams: { question: { world: "jungle", steps: [{ clue: "picture", decoys: 1 }, { clue: "picture", decoys: 2 }] } },
      component: BigExplore,
    },
  },
};
