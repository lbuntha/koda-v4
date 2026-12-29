import type { Skill } from "../types";
import { registerSkillArt } from "../../assets/svg/skillArt";
import { registerSkillVoice } from "../../lib/voiceClips";
import { describeSkill } from "../describe";
import manifestJson from "./manifest.json";
import lessonsJson from "./lessons.json";
import audioManifest from "./audio/manifest.json";
import voiceJson from "./voice.json";
import { TapPaint } from "./activities/TapPaint";
import { SortPaint } from "./activities/SortPaint";
import { BuildPicture, FreeDraw, MakeIt, PaintPicture, StickerScene, TraceLine } from "./activities/boards";
import { artVoiceLines } from "./internal/voiceLines";
import { paintSheet, tapSheet, traceSheet } from "./internal/worksheet";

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
  voiceLines: artVoiceLines,
  activities: {
    tap: { id: "tap", name: "Tap the right paint", defaultParams: { mode: "mix", countRange: [2, 4], questionsPerRound: 3 }, component: TapPaint, worksheet: tapSheet },
    trace: { id: "trace", name: "Trace a line", defaultParams: { mode: "straight", questionsPerRound: 3 }, component: TraceLine, worksheet: traceSheet },
    paint: { id: "paint", name: "Paint a picture", defaultParams: { mode: "match", countRange: [2, 4], questionsPerRound: 3 }, component: PaintPicture, worksheet: paintSheet },
    // No worksheet for these: they need hands on the screen, not a pencil.
    sort: { id: "sort", name: "Sort the paints", defaultParams: { mode: "warm-cool", countRange: [2, 4], questionsPerRound: 3 }, component: SortPaint, worksheet: undefined },
    build: { id: "build", name: "Build with shapes", defaultParams: { countRange: [2, 5], questionsPerRound: 3 }, component: BuildPicture, worksheet: undefined },
    make: { id: "make", name: "Make a face", defaultParams: { mode: "face", questionsPerRound: 2 }, component: MakeIt, worksheet: undefined },
    scene: { id: "scene", name: "Make a place", defaultParams: { questionsPerRound: 2 }, component: StickerScene, worksheet: undefined },
    draw: { id: "draw", name: "Draw", defaultParams: { questionsPerRound: 2 }, component: FreeDraw, worksheet: undefined },
  },
};
