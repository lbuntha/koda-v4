import type { Skill } from "../types";
import { describeSkill } from "../describe";
import manifestJson from "./manifest.json";
import lessonsJson from "./lessons.json";
import { MarketDay } from "./activities/MarketDay";
import { registerSkillArt } from "../../assets/svg/skillArt";
import { registerSkillVoice } from "../../lib/voiceClips";
import audioManifest from "./audio/manifest.json";

/**
 * Market Day — shop, pay and get your change, in riel and in dollars.
 *
 * One screen, four activities: `notes` (meet and count the money), `pay`
 * (tap notes from a wallet into a tray), `stall` (read, compare and choose
 * by price) and `till` (totals, change, saving, dollars to riel). Lessons are
 * specs; every play draws new numbers, alternating ៛ and $ question by question.
 */
const info = describeSkill(manifestJson, lessonsJson);

/** Items and icons, referenced as `market-day-mango`, `market-day-till`… */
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

const activity = (id: string, name: string, defaultParams: Record<string, unknown>) => ({
  id,
  name,
  defaultParams: { ...defaultParams, questionsPerRound: 6 },
  component: MarketDay,
  worksheet: undefined,
});

export const skill: Skill = {
  ...info,
  assets,
  activities: {
    notes: activity("notes", "Meet the Money", { mode: "name", notes: [1, 5, 10], choices: 3 }),
    pay: activity("pay", "Pay at the Stall", { mode: "mixed", notes: [1, 5, 10], price: [3, 20] }),
    stall: activity("stall", "Price Tags", { mode: "compare", price: [3, 60] }),
    till: activity("till", "The Till", { mode: "total", price: [1, 40], items: 2 }),
  },
};
