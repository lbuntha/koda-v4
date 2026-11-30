import { afterEach, describe, expect, it } from "vitest";
import { describeSkillLocales } from "../kit/testing";
import { PreferencesAPI } from "../../lib/preferences";
import { skill } from ".";
import en from "./locales/en.json";
import km from "./locales/km.json";
import { buildQuestion, type MarketSetup } from "./internal/questions";
import { marketHints } from "./internal/hints";

/* The engine's words are translated in full; lesson copy is content and stays in English. */
describeSkillLocales("market-day", { source: { dir: "src/skills/market-day", helper: "tx" } });

type Tree = { [k: string]: string | Tree };
const leaves = (t: Tree, at = ""): string[] =>
  Object.entries(t).flatMap(([k, v]) => (typeof v === "string" || "other" in v ? [at ? `${at}.${k}` : k] : leaves(v, at ? `${at}.${k}` : k)));

it("Khmer has every line English has", () => {
  expect(leaves(en as Tree).filter((k) => !leaves(km as Tree).includes(k))).toEqual([]);
});

const khmer = /[ក-៿]/;

describe("Market Day in Khmer", () => {
  afterEach(() => PreferencesAPI.update({ language: null }));

  it("words every prompt and hint in Khmer, keeping the prices", () => {
    PreferencesAPI.update({ language: "km" });
    for (const l of skill.lessons) {
      const setup = (l.params as { question: MarketSetup }).question;
      for (let i = 1; i <= 4; i += 1) {
        const q = buildQuestion(setup, i, `km-${l.id}`);
        expect(q.prompt, l.id).toMatch(khmer);
        expect(q.prompt, l.id).not.toMatch(/skills\.market-day/);
        if (!setup.practice) for (const r of marketHints(q, { tray: [], counted: 0, placed: [], days: 0 })) expect(r, l.id).toMatch(khmer);
      }
    }
  });
});
