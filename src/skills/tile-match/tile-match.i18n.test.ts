import { afterEach, describe, expect, it } from "vitest";
import { describeSkillLocales } from "../kit/testing";
import { PreferencesAPI } from "../../lib/preferences";
import { skill } from ".";
import en from "./locales/en.json";
import km from "./locales/km.json";
import { buildQuestion, tileHints, type TileSetup } from "./internal/questions";

/* The engine's words are translated in full; lesson copy stays English, as in every skill. */
describeSkillLocales("tile-match", { source: { dir: "src/skills/tile-match", helper: "tx" } });

type Tree = { [k: string]: string | Tree };
const leaves = (t: Tree, at = ""): string[] =>
  Object.entries(t).flatMap(([k, v]) => {
    const key = at ? `${at}.${k}` : k;
    return typeof v === "string" ? [key] : leaves(v, key);
  });

it("Khmer has every line English has", () => {
  expect(leaves(en as Tree).filter((k) => !leaves(km as Tree).includes(k))).toEqual([]);
});

const khmer = /[ក-៿]/;
const setupOf = (id: string): TileSetup => (skill.lessons.find((l) => l.id === id)!.params as { question: TileSetup }).question;

describe("Tile Match in Khmer", () => {
  afterEach(() => PreferencesAPI.update({ language: null }));

  it("words prompts, number words, clock times and hints in Khmer, keeping the numbers", () => {
    PreferencesAPI.update({ language: "km" });
    for (const id of ["number-words", "clock-match", "odd-or-even", "add-within-ten", "make-ten-pairs", "fruit-warm-up"]) {
      const q = buildQuestion(setupOf(id), 1, `km-${id}`, "KH");
      expect(q.prompt, id).toMatch(khmer);
      const alive = new Set(q.board.tiles.map((t) => t.id));
      for (const rung of tileHints(q.board, alive, [])) expect(rung, id).toMatch(khmer);
      for (const rung of tileHints(q.board, alive, [q.board.tiles[q.board.path[0]]])) expect(rung, id).not.toMatch(/skills\.tile-match/);
    }
    const words = buildQuestion(setupOf("number-words"), 1, "kmw", "KH").board.tiles.filter((t) => t.face.kind === "word");
    expect(words.length).toBeGreaterThan(0);
    for (const t of words) expect(t.face.text).toMatch(khmer);
  });

  it("goes back to English when the language does", () => {
    PreferencesAPI.update({ language: "km" });
    const q = buildQuestion(setupOf("add-within-ten"), 1, "lang");
    PreferencesAPI.update({ language: "en" });
    expect(buildQuestion(setupOf("add-within-ten"), 1, "lang").prompt).toMatch(/^Match 3 worth the same/);
    expect(q.prompt).toMatch(khmer);
  });
});
