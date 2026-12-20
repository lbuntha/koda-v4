import { describe, expect, it } from "vitest";
import { expandStandard } from "./expand.mjs";
import standard from "./standard.json";
import seed from "../../../../server/app/skill_defaults.json";
import { SKILLS } from "../../registry";

const ids = standard.features.map((f) => f.id);
const keys = standard.settings.map((s) => s.key);

describe("kit standard features and settings", () => {
  it("has one entry per id, each fully described", () => {
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(keys).size).toBe(keys.length);
    for (const f of standard.features) {
      expect(f.name && f.description && f.tag).toBeTruthy();
    }
    for (const s of standard.settings) expect(s).toHaveProperty("default");
  });

  it("fills in the shared entries first, in the kit's order, and keeps the skill's own", () => {
    const out = expandStandard(
      {
        id: "demo",
        standard: { features: ["premium_lessons", { id: "audio_speech", isEnabled: false }], settings: ["freeLessons", "speechRate"] },
        features: [{ id: "demo_only", name: "Demo", description: "d", isEnabled: true }],
        settingsSchema: [{ key: "own", label: "Own", type: "number", min: 0, max: 1, step: 1 }],
        settings: { freeLessons: 9, own: 1 },
      },
      standard,
    );
    expect(out.features.map((f: { id: string }) => f.id)).toEqual(["audio_speech", "premium_lessons", "demo_only"]);
    expect(out.features[0].isEnabled).toBe(false);
    expect(out.settingsSchema.map((s: { key: string }) => s.key)).toEqual(["speechRate", "freeLessons", "own"]);
    expect(out.settingsSchema[0]).not.toHaveProperty("default");
    expect(out.settings).toEqual({ speechRate: 1, freeLessons: 9, own: 1 });
    expect(out).not.toHaveProperty("standard");
  });

  it("refuses an unknown id, or a standard one redefined by the skill", () => {
    expect(() => expandStandard({ id: "x", standard: { features: ["nope"] } }, standard)).toThrow(/not a standard feature/);
    expect(() =>
      expandStandard({ id: "x", standard: { features: ["audio_speech"] }, features: [{ id: "audio_speech" }] }, standard),
    ).toThrow(/remove it/);
  });

  it("gives the app and the server seed the same switches and settings for every skill", () => {
    for (const skill of SKILLS) {
      const row = (seed as Array<{ id: string; features: { id: string; name: string }[]; settings: Record<string, unknown>; settingsSchema: { key: string }[] }>)
        .find((r) => r.id === skill.manifest.id);
      expect(row, `${skill.manifest.id} missing from skill_defaults.json — run npm run skills:seed`).toBeTruthy();
      expect(row!.features.map((f) => [f.id, f.name])).toEqual(skill.features.map((f) => [f.id, f.name]));
      expect(row!.settingsSchema.map((s) => s.key)).toEqual(skill.settingsSchema.map((s) => s.key));
      expect(row!.settings).toEqual(skill.settings);
    }
  });

  it("gives the server seed every lesson with the app's icon", () => {
    for (const skill of SKILLS) {
      const row = (seed as Array<{ id: string; lessons?: { id: string; icon?: string }[] }>).find((r) => r.id === skill.manifest.id);
      expect(row?.lessons?.map((l) => [l.id, l.icon]), `${skill.manifest.id}: run npm run skills:seed`).toEqual(
        skill.lessons.map((l) => [l.id, (l as { icon?: string }).icon]),
      );
    }
  });

  it("counting uses the standard, with its own 1-to-1 badges and 10 free lessons", () => {
    const counting = SKILLS.find((s) => s.manifest.id === "counting")!;
    expect(counting.features.map((f) => f.id)).toEqual([
      "audio_speech", "sound_chimes", "haptic_feedback", "guide_coach", "guide_voice", "step_context_tags",
      "learn_together", "adaptive_questions", "follow_interests", "find_your_start", "premium_lessons", "counting_badges",
    ]);
    expect(counting.settings.freeLessons).toBe(10);
  });
});
