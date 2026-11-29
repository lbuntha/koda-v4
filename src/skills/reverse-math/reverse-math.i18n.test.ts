import { afterEach, describe, expect, it } from "vitest";
import { describeSkillLocales } from "../kit/testing";
import { PreferencesAPI } from "../../lib/preferences";
import { skill } from ".";
import en from "./locales/en.json";
import km from "./locales/km.json";
import { plain } from "./internal/format";
import { buildQuestion, reverseHints, type ReverseSetup } from "./internal/questions";

/*
 * The engine's words — prompts, hints, story templates — are translated in
 * full. Lesson copy is content and stays in English, as in every skill.
 */
describeSkillLocales("reverse-math", { source: { dir: "src/skills/reverse-math", helper: "tx" } });

type Tree = { [k: string]: string | Tree };
const leaves = (t: Tree, at = ""): string[] =>
  Object.entries(t).flatMap(([k, v]) => {
    const key = at ? `${at}.${k}` : k;
    // A plural ({one, other}) is one line, whatever forms a language needs.
    return typeof v === "string" || "other" in v ? [key] : leaves(v, key);
  });

it("Khmer has every engine line English has", () => {
  expect(leaves(en as Tree).filter((k) => !leaves(km as Tree).includes(k))).toEqual([]);
});

const khmer = /[ក-៿]/;
const setupOf = (id: string): ReverseSetup => (skill.lessons.find((l) => l.id === id)!.params as { question: ReverseSetup }).question;

describe("Reverse Math in Khmer", () => {
  afterEach(() => PreferencesAPI.update({ language: null }));

  it("words prompts, hints and every story kind in Khmer, keeping the generated numbers", () => {
    PreferencesAPI.update({ language: "km" });
    for (const id of ["first-backwards-story", "two-changes-story", "sharing-story", "pocket-money", "when-did-she-leave", "fraction-left", "doubling-days", "story-to-equation", "think-harder", "is-it-right"]) {
      for (let i = 1; i <= 6; i += 1) {
        const q = buildQuestion(setupOf(id), i, `km-${id}`, "KH");
        expect(q.prompt, id).toMatch(khmer);
        expect(q.words, id).toMatch(khmer);
        expect(q.words, id).not.toMatch(/skills\.reverse-math/);
        if (q.mode === "story") expect(q.words, id).toContain(plain(q.chain.output, q.display));
        for (const rung of reverseHints(q, 0, q.chain.output)) expect(rung, id).toMatch(khmer);
      }
    }
  });

  it("goes back to English when the language does", () => {
    PreferencesAPI.update({ language: "km" });
    const q = buildQuestion(setupOf("two-boxes"), 1, "lang");
    PreferencesAPI.update({ language: "en" });
    expect(buildQuestion(setupOf("two-boxes"), 1, "lang").prompt).toMatch(/^The number came out/);
    expect(q.prompt).toMatch(khmer);
  });
});
