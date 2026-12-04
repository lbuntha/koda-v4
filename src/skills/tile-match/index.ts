import type { Skill } from "../types";
import { describeSkill } from "../describe";
import manifestJson from "./manifest.json";
import lessonsJson from "./lessons.json";
import { TileMatch } from "./activities/TileMatch";
import { registerSkillArt } from "../../assets/svg/skillArt";
import { registerSkillVoice } from "../../lib/voiceClips";
import audioManifest from "./audio/manifest.json";

/**
 * Tile Match — same value, different look. Match 3!
 *
 * One activity, `board`: tiles stacked in layers, a 7-space tray, and groups
 * of tiles worth the same shown in different ways. Lessons are board specs
 * (a topic, ranges, size, depth, look-alikes); every play deals a new board,
 * built backwards so it can always be cleared.
 */
const info = describeSkill(manifestJson, lessonsJson);

/** Picture themes, referenced as `tile-match-fruit-apple`, `tile-match-reef-sea-turtle`… */
const assets = registerSkillArt(info.manifest.id, import.meta.glob("./assets/*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>);

registerSkillVoice(
  audioManifest as Record<string, string>,
  import.meta.glob("./audio/**/*.{wav,mp3,ogg,m4a}", { query: "?url", import: "default", eager: true }) as Record<string, string>,
  {},
  info.manifest.id,
);

export const skill: Skill = {
  ...info,
  assets,
  activities: {
    board: {
      id: "board",
      name: "Tile Board",
      defaultParams: { topic: "count", min: 1, max: 10, groups: [4, 4], layers: [2, 2], questionsPerRound: 3 },
      component: TileMatch,
      worksheet: undefined,
    },
  },
};
