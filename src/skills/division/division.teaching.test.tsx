import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { skill } from ".";
import { renderActivity, type ActivityHarness } from "../kit/testing";
import { teachingLessons } from "./internal/examples";
import { numberWord } from "../kit/number/words";
import { ROUTES, routeLabel } from "./activities/StrategyPicker";

HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
HTMLDialogElement.prototype.close ??= function () { this.open = false; };

/**
 * A wrong answer is where a child learns, so every method is played through one.
 *
 * Two misses, the walk-through, and back to the board: the answer may not be
 * shown or said anywhere on the way, because finding it is the child's part.
 */
type Lesson = (typeof teachingLessons)[number];
const modeOf = (lesson: Lesson): string => (lesson.params.question as { mode?: string }).mode ?? "compare_paths";
const expected = (h: ActivityHarness) => (h.koda.only("learning.present").at(-1)!.args[0] as { expected: string }).expected;
const said = (h: ActivityHarness) => h.koda.only("speech.say").map((call) => String(call.args[0]));
const count = (h: ActivityHarness) => h.koda.count("learning.answered");
const lastCorrect = (h: ActivityHarness) => (h.koda.only("learning.answered").at(-1)!.args[0] as { correct: boolean }).correct;
const numbers = (name: string) => (name.match(/\d+/g) ?? []).map(Number);
/* Read straight from the page: a role query over a 144-cell table takes seconds. */
const nameOf = (button: Element) => (button.getAttribute("aria-label") ?? button.textContent ?? "").trim();
const buttons = () => [...document.querySelectorAll("button")];
const live = (_h?: ActivityHarness) => buttons().filter((button) => !button.disabled).map(nameOf);
const press = async (name: string | RegExp) => {
  const button = buttons().find((one) => typeof name === "string" ? nameOf(one) === name : name.test(nameOf(one)));
  if (!button) throw new Error(`no button ${name} among ${live().join(" | ")}`);
  await act(async () => button.click());
};
const wrong = (h: ActivityHarness, shape: RegExp) => live(h).find((name) => shape.test(name) && String(numbers(name)[0]) !== expected(h))!;

/** Type a number on the pad, one key at a time. */
const type = async (text: string) => { for (const key of text) await press(new RegExp(`^(Digit |Type )?${key}$`)); };
const pick = async (h: ActivityHarness, shape = /^\d+$/) => press(wrong(h, shape));

/** The method done properly, then one wrong answer. */
const MISS: Record<string, (h: ActivityHarness, mode: string) => Promise<void>> = {
  async share(h, mode) {
    if (mode === "which_meaning") return press(expected(h) === "size" ? "How many groups are there?" : "How many go in each one?");
    if (mode === "to_equation") return press(live(h).find((name) => name.includes(" = ") && name !== expected(h))!);
    if (mode === "zero_rules" && expected(h) !== "cannot") return press("This cannot be done");
    const pile = () => Number(document.querySelector("[data-testid=pile]")?.getAttribute("aria-label")?.match(/\d+/)?.[0] ?? 0);
    const plates = () => live(h).filter((name) => /^Group \d+, holding/.test(name));
    if (mode === "group_by_size") {
      const size = numbers(h.text().match(/Make groups of \d+/)![0])[0];
      while (pile() > 0) {
        await press("Start a new group");
        for (let n = 0; n < size; n += 1) await press(plates().at(-1)!);
      }
    } else while (pile() >= plates().length && plates().length > 0) for (let i = 0; i < plates().length; i += 1) await press(plates()[i]);
    while (pile() > 0) await press(/^Leftover box/);
    await pick(h);
  },
  async array(h, mode) {
    if (mode === "two_divisions") return press(live(h).find((name) => name.includes(" ÷ ") && name !== expected(h))!);
    if (live(h).includes("Place the rest")) {
      if (mode === "total_and_side") {
        const rows = numbers(h.text().match(/into \d+ equal rows/)![0])[0];
        for (let i = 0; i < rows; i += 1) await press("Add a row");
      }
      await press("Place the rest");
    }
    await pick(h);
  },
  async numberline(h) {
    const hop = () => live(h).find((name) => /^Hop (back|on)/.test(name));
    while (hop() && !h.text().includes("? × ")) await press(hop()!);
    await pick(h);
  },
  async facts(h, mode) {
    if (mode === "family") {
      const right = expected(h).split(" | ");
      if (count(h) === 0) await press(live(h).find((name) => /[×÷]/.test(name) && !right.includes(name))!);
      return press(/^Check these/);
    }
    if (mode === "table_divide") {
      const [total] = numbers(h.text().match(/Find \d+/)![0]);
      await press(new RegExp(`holding ${total}$`));
    }
    if (mode === "known_fact") for (const fact of live(h).filter((name) => / [×÷+−] /.test(name))) if (live(h).includes(fact)) await press(fact);
    await pick(h);
  },
  async remainder(h, mode) {
    const right = expected(h);
    if (mode === "choose_form") return press(live(h).find((name) => /\d/.test(name) && /buses|boxes|eggs|children|pencils/.test(name) && name !== right)!);
    if (!right.includes(" r ")) return pick(h);
    await press(/^How many whole groups/);
    await type("1");
    await press(/^Left over/);
    await type("1");
    await press("Check");
  },
  async chart(h) {
    const boxes = live(h).filter((name) => /^(Answer for|Altogether)/.test(name)).map((name) => name.split(":")[0]);
    for (const box of boxes) {
      await press(new RegExp(`^${box}`));
      if (live(h).find((name) => name.startsWith(box))!.includes("empty")) await type("999");
    }
    await press("Check");
  },
  async chunk(h) {
    const chunk = () => live(h).filter((name) => /^Take away/.test(name));
    const left = () => Number(document.querySelector("[data-testid=remaining]")!.textContent);
    for (let guard = 0; guard < 20 && chunk().length > 0; guard += 1) {
      await press(chunk().find((name) => numbers(name)[0] * numbers(name)[1] <= left())!);
    }
    await type("999");
    await press("Check");
  },
  async column() {
    // Nine never fits first: the leading working is always smaller than nine divisors.
    const working = document.querySelector("[data-testid=working]")?.textContent?.match(/\d+/g)?.map(Number);
    const [divisor, amount] = working ?? [1, 0];
    await type(String(Math.floor(amount / divisor) === 9 ? 0 : 9));
  },
  async factors(h, mode) {
    if (["last_digit", "digit_sum", "combined_test"].includes(mode)) return press(expected(h) === "yes" ? "No" : "Yes");
    if (mode === "prime_factors") {
      const [leaf] = live(h).filter((name) => /^Split \d+$/.test(name));
      await press(leaf);
      return press(live(h).find((name) => { const [a, b] = numbers(name); return / × /.test(name) && a * b !== numbers(leaf)[0]; })!);
    }
    const right = expected(h).split(", ");
    await press(live(h).find((name) => /^\d+$/.test(name) && !right.includes(name))!);
    await press("That is all of them");
  },
  async estimate(h, mode) {
    if (mode === "reasonable") return press(expected(h) === "yes" ? "No chance" : "Could be");
    if (mode === "check_back") return press(live(h).find((name) => name.includes(" = ") && name !== expected(h))!);
    const divisor = numbers(h.text().match(/÷ \d+/)![0])[0];
    await press(live(h).find((name) => /^\d+$/.test(name) && Number(name) % divisor !== 0)!);
  },
  async story(h) {
    for (let guard = 0; guard < 12 && h.text().includes("Cut the bar into the right number of parts first."); guard += 1) await press("One part more");
    await pick(h);
  },
  async strategy(h) {
    const fits = expected(h).split(" | ").map(routeLabel);
    await press(ROUTES.map((route) => route.label).find((label) => live(h).includes(label) && !fits.includes(label))!);
  },
};

const open = (lesson: Lesson, features?: Record<string, boolean>) => {
  const { play, guide, question } = lesson.params as { play: object; guide: object; question: Record<string, unknown> };
  return renderActivity(skill.activities[lesson.activity.split("/")[1]], {
    skillId: "division", params: { ...question, play, guide } as Record<string, unknown>, features,
    lesson: { id: lesson.id, title: lesson.title, levelNumber: 1 },
  });
};

describe("a wrong answer teaches the method and keeps the answer back", () => {
  it.each(teachingLessons.map((lesson) => [lesson.id, lesson] as const))("%s", async (_id, lesson) => {
    const mode = modeOf(lesson);
    const miss = MISS[lesson.activity.split("/")[1]];
    const h = open(lesson);
    const right = expected(h);
    const tip = (lesson.params as { play: { kidTip: string } }).play.kidTip;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      await miss(h, mode);
      expect(count(h), "the miss was not scored").toBe(attempt);
      expect(lastCorrect(h)).toBe(false);
      expect(h.text()).toContain(tip);
      expect(buttons().map(nameOf).filter((name) => name === "Learn with an example").length).toBeGreaterThan(attempt === 1 ? 1 : 0);
      expect(buttons().map(nameOf).includes("Let's do it together")).toBe(attempt === 2);
      if (attempt === 1) await press(/^Try again$/);
    }
    const before = said(h).length;
    await press("Let's do it together");
    for (let taps = 0; taps < 14 && !buttons().map(nameOf).includes("Now you try"); taps += 1) {
      const steps = [...h.screen.getByTestId("walkthrough").querySelectorAll("button")];
      expect(steps, "one thing to tap at a time").toHaveLength(1);
      await act(async () => steps[0].click());
    }
    // Counting hops or groups is said as the child does it; any other answer is theirs to say.
    if (/^\d+$/.test(right) && ["share_out", "halve", "total_and_side"].includes(mode)) {
      expect(said(h).slice(before), "Koda said the answer").not.toContain(numberWord(Number(right)));
    }
    await press("Now you try");
    expect(h.screen.queryByTestId("walkthrough")).toBeNull();
    // The child can now do it alone, and a miss from here is still theirs to make.
    await miss(h, mode);
    expect(count(h)).toBe(3);
    h.unmount();
  });
});

it("honours the learn_together switch", async () => {
  const h = open(teachingLessons.find((lesson) => modeOf(lesson) === "easy_divisors")!, { learn_together: false });
  await MISS.facts(h, "easy_divisors");
  await press(/^Try again$/);
  await MISS.facts(h, "easy_divisors");
  expect(buttons().map(nameOf)).not.toContain("Let's do it together");
  h.unmount();
});

it("takes the counts off the plates once they would be the answer", async () => {
  const h = renderActivity(skill.activities.share, { params: { mode: "share_out", divisorRange: [2, 2], quotientRange: [4, 4] } });
  const counts = () => [...document.querySelectorAll("span")].filter((one) => one.textContent === "4").length;
  for (let i = 0; i < 8; i += 1) await press(new RegExp(`^Group ${(i % 2) + 1},`));
  expect(counts()).toBe(0);
  h.unmount();
});

it("leaves adding the parts to the child", async () => {
  const h = renderActivity(skill.activities.chart, { params: { mode: "split_exact" } });
  expect(live(h).some((name) => name.startsWith("Altogether"))).toBe(true);
  expect(buttons().find((one) => nameOf(one) === "Check")!.disabled).toBe(true);
  h.unmount();
});

it("counts the lesson's own steps as the child's work, not as help", async () => {
  const h = open(teachingLessons.find((lesson) => modeOf(lesson) === "known_fact")!);
  const [total, divisor] = numbers(h.text().match(/\d+ ÷ \d+/)![0]);
  await press(live(h).find((name) => name.startsWith(`${divisor} × `) && name.endsWith(` = ${total}`))!);
  await pick(h);
  expect(h.koda.count("learning.supportUsed")).toBe(0);
  h.unmount();
});

it("keeps practice free of help after a miss", async () => {
  const h = renderActivity(skill.activities.facts, { params: { practice: true, modes: ["easy_divisors"], guide: { enabled: true } } });
  for (let i = 0; i < 2; i += 1) {
    await MISS.facts(h, "easy_divisors");
    expect(buttons().map(nameOf)).not.toContain("Learn with an example");
    expect(buttons().map(nameOf)).not.toContain("Let's do it together");
    await press(/^Try again$/);
  }
  h.unmount();
});

it("gives the child a way back wherever the board holds their work", async () => {
  const first: Record<string, [string, RegExp]> = {
    share: ["share_out", /^Group 1, holding/],
    array: ["total_and_side", /row/i],
    numberline: ["back_to_zero", /^Hop back/],
    facts: ["family", /÷|×/],
    remainder: ["record", /^Digit 1$/],
    chart: ["split_exact", /^Digit 1$/],
    chunk: ["chunks", /^Take away 1 lots/],
    column: ["short_exact", /^Digit 3$/],
    factors: ["factor_pairs", /^1$/],
  };
  for (const [engine, [mode, move]] of Object.entries(first)) {
    const h = renderActivity(skill.activities[engine], {
      // 93 ÷ 3 on the written method, so that the first digit is the right one.
      params: { question: engine === "column" ? { mode, divisorRange: [3, 3], quotientRange: [31, 31] } : { mode } },
    });
    expect(h.buttons(), engine).not.toContain("Start over");
    await h.press(h.buttons().find((name) => move.test(name))!);
    expect(h.buttons(), engine).toContain("Start over");
    const answered = h.koda.count("learning.answered");
    await h.press("Start over");
    expect(h.buttons(), engine).not.toContain("Start over");
    expect(h.koda.count("learning.answered"), engine).toBe(answered);
    h.unmount();
  }
});
