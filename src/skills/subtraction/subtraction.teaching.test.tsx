import { act, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { skill } from ".";
import { renderActivity, type ActivityHarness } from "../kit/testing";
import { teachingLessons } from "./internal/examples";
import { numberWord } from "./internal/data/subtractionNumbers";

HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
HTMLDialogElement.prototype.close ??= function () { this.open = false; };

/**
 * A wrong answer is where a child learns, so every method is played through one.
 *
 * Two misses, the walk-through, and back to the board: the answer may not be
 * shown or said anywhere on the way, because finding it is the child's part.
 */
const expected = (h: ActivityHarness) => (h.koda.only("learning.present").at(-1)!.args[0] as { expected: string }).expected;
const said = (h: ActivityHarness) => h.koda.only("speech.say").map((call) => String(call.args[0]));
const count = (h: ActivityHarness) => h.koda.count("learning.answered");
const fill = (h: ActivityHarness, value: string) => h.screen.getAllByRole("textbox").forEach((box) => {
  if (!(box as HTMLInputElement).disabled) fireEvent.change(box, { target: { value } });
});
/** `digit` typed in every box, or the next one when that would happen to be the answer (questions are random). */
const wrongDigit = (h: ActivityHarness, digit: number) => (new RegExp(`^${digit}+$`).test(expected(h)) ? String(digit + 1) : String(digit));
const wrongNumber = (h: ActivityHarness, right: string, prefix = "") =>
  h.buttons().find((name) => new RegExp(`^${prefix}\\d+$`).test(name) && name !== `${prefix}${right}`)!;
const pressAll = async (h: ActivityHarness, name: RegExp, until: () => boolean) => {
  for (let guard = 0; guard < 25 && !until(); guard += 1) {
    const next = h.buttons().find((button) => name.test(button));
    if (!next) return;
    await h.press(next);
  }
};

const MISS: Record<string, (h: ActivityHarness, mode: string) => Promise<void>> = {
  async tray(h, mode) {
    const right = expected(h);
    if (mode === "fingers") {
      // Lower one finger too many, or one too few when none would be left.
      const goal = Number(right) === 0 ? 1 : Number(right) - 1;
      await h.press(new RegExp(`^Finger ${goal + 1}, (raised|lowered)$`));
      if (h.buttons().includes(`Finger ${goal + 1}, raised`)) await h.press(`Finger ${goal + 1}, raised`);
      return h.press("Check");
    }
    if (mode === "equation_match") return h.press(h.buttons().find((name) => name.includes(" = ") && name !== right)!);
    if (mode === "match_groups") for (let guard = 0; guard < 12 && !wrongNumber(h, right); guard += 1) {
      await h.press(h.buttons().find((name) => /^Larger group .*\d+$/.test(name))!);
      await h.press(h.buttons().find((name) => /^Smaller group .*\d+$/.test(name))!);
    }
    await pressAll(h, /^\w+ \d+$/, () => Boolean(wrongNumber(h, right)));
    return h.press(wrongNumber(h, right));
  },
  async frames(h) {
    await pressAll(h, /^Frame space \d+, filled$/, () => Boolean(wrongNumber(h, expected(h))));
    await h.press(wrongNumber(h, expected(h)));
  },
  async bonds(h) { await h.press(wrongNumber(h, expected(h))); await h.press("Check"); },
  async numberline(h) {
    for (let guard = 0; guard < 24 && !wrongNumber(h, expected(h)); guard += 1) {
      for (const jump of h.buttons().filter((name) => /^(Jump|Shift)/.test(name))) if (h.buttons().includes(jump)) await h.press(jump);
    }
    await h.press(wrongNumber(h, expected(h)));
  },
  async facts(h, mode) {
    if (mode === "family") { fill(h, "99"); return h.press("Check all four"); }
    for (const route of h.buttons().filter((name) => /^Helper fact|\+.*=/.test(name))) {
      if (wrongNumber(h, expected(h))) break;
      await h.press(route);
    }
    await h.press(wrongNumber(h, expected(h)));
  },
  async base10(h, mode) {
    if (h.screen.queryAllByRole("textbox").length === 0) {
      if (mode === "trade_ten") await h.press("Break 1 ten into 10 ones");
      if (mode === "trade_hundred") await h.press("Break 1 hundred into 10 tens");
      for (const block of ["unit", "ten-rod", "hundred-flat"]) {
        for (let guard = 0; guard < 10 && h.buttons().includes(`Take ${block} 1`); guard += 1) await h.press(`Take ${block} 1`);
      }
    }
    fill(h, wrongDigit(h, 1));
    await h.press("Check");
  },
  async chart(h) { fill(h, expected(h) === "99" ? "98" : "99"); await h.press("Check"); },
  async column(h) {
    const digit = wrongDigit(h, 0);
    for (const place of ["ones", "tens", "hundreds"]) {
      const box = h.screen.queryByRole("textbox", { name: `${place} column` });
      if (box) fireEvent.change(box, { target: { value: digit } });
    }
    await h.press("Check");
  },
  async estimate(h, mode) {
    if (mode === "round_estimate") {
      const round = h.buttons().find((name) => /^Round both/.test(name));
      if (round) await h.press(round);
      return h.press(wrongNumber(h, expected(h), "about "));
    }
    const [verdict] = expected(h).split(",");
    await h.press(verdict === "yes" ? "Not reasonable" : "Reasonable");
    await h.press("It is about ten times too big.");
    await h.press("Check");
  },
  async story(h, mode) {
    const [first, last] = expected(h).split(",");
    if (mode === "multi_step" && h.text().includes("after finding more")) await h.press(first);
    await h.press(wrongNumber(h, mode === "multi_step" ? last : first));
  },
  async strategy(h) {
    const fits = expected(h).split("|");
    const names: Record<string, string> = { count_back: "Count back", count_up: "Count up", bridge_ten: "Bridge through ten", constant_difference: "Keep the same difference",
      compensate: "Subtract a friendly number", place_value_jumps: "Take the tens, then the ones", written_column: "Write it in columns" };
    await h.press(h.buttons().find((name) => Object.entries(names).some(([id, title]) => name.startsWith(title) && !fits.includes(id)))!);
  },
};

const open = (lesson: (typeof teachingLessons)[number], features?: Record<string, boolean>) => {
  const { play, guide, question } = lesson.params as { play: object; guide: object; question: Record<string, unknown> };
  return renderActivity(skill.activities[lesson.activity.split("/")[1]], {
    skillId: "subtraction", params: { ...question, play, guide } as Record<string, unknown>, features,
    lesson: { id: lesson.id, title: lesson.title, levelNumber: 1 },
  });
};
const canMiss = teachingLessons.filter((lesson) => !["remainder", "count_back", "path_back"].includes(lesson.params.question.mode!));

describe("a wrong answer teaches the method and keeps the answer back", () => {
  it.each(canMiss.map((lesson) => [lesson.id, lesson] as const))("%s", async (_id, lesson) => {
    const mode = lesson.params.question.mode!;
    const miss = MISS[lesson.activity.split("/")[1]];
    let h = open(lesson);
    // 1 − 1 on one finger cannot be answered wrong: ask for another question.
    while (mode === "fingers" && !h.buttons().some((name) => name.startsWith("Finger 2,"))) {
      h.unmount();
      h = open(lesson);
    }
    const right = expected(h).split(/[,|]/);
    const tip = (lesson.params as { play: { kidTip: string } }).play.kidTip;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      await miss(h, mode);
      expect(count(h), "the miss was not scored").toBe(attempt);
      expect((h.koda.only("learning.answered").at(-1)!.args[0] as { correct: boolean }).correct).toBe(false);
      expect(h.text()).toContain(tip);
      // The claim lesson states a sum as its question; no other may show one.
      if (mode !== "reasonable") expect(h.text()).not.toMatch(/ (minus|plus|and) \d+ (is|are|equals) \d+/);
      // Offered on the wrong-answer card itself, until "together" takes its place.
      expect(h.buttons().filter((name) => name === "Learn with an example").length).toBeGreaterThan(attempt === 1 ? 1 : 0);
      expect(h.buttons().includes("Let's do it together")).toBe(attempt === 2);
      if (attempt === 1) await h.press(/^Try again$/);
    }
    const before = said(h).length;
    await h.press("Let's do it together");
    for (let taps = 0; taps < 14 && !h.buttons().includes("Now you try"); taps += 1) {
      const walk = h.screen.getByTestId("walkthrough");
      const steps = [...walk.querySelectorAll("button")];
      expect(steps, "one thing to tap at a time").toHaveLength(1);
      await act(async () => steps[0].click());
    }
    if (/^\d+$/.test(right[0]) && right.length === 1 && !["count_up", "subtrahend_unknown", "missing_addend", "remove_change", "compare_difference"].includes(mode)) {
      expect(said(h).slice(before), "Koda said the answer").not.toContain(numberWord(Number(right[0])));
    }
    await h.press("Now you try");
    expect(h.screen.queryByTestId("walkthrough")).toBeNull();
    // The child can now do it alone, and a miss from here is still theirs to make.
    await miss(h, mode);
    expect(count(h)).toBe(3);
    h.unmount();
  });
});

it("does not print the answer once the last one is taken away", async () => {
  for (const [name, params, move] of [
    ["frames", { mode: "ten", minuendRange: [9, 9], subtrahendRange: [2, 2] }, /^Frame space \d+, filled$/],
    ["tray", { mode: "remove", minuendRange: [9, 9], subtrahendRange: [2, 2] }, /^\w+ \d+$/],
  ] as const) {
    const h = renderActivity(skill.activities[name], { params: { ...params } });
    await h.press(h.buttons().find((button) => move.test(button))!);
    expect(h.text()).toContain("8remain");
    await h.press(h.buttons().find((button) => move.test(button))!);
    expect(h.text()).toContain("?remain");
    expect(h.text()).not.toContain("7remain");
    await h.press("7");
    expect(h.text()).toContain("7remain");
    h.unmount();
  }
});

it("honours the learn_together switch", async () => {
  const lesson = teachingLessons.find((entry) => entry.params.question.mode === "from_ten")!;
  const h = open(lesson, { learn_together: false });
  await MISS.frames(h, "from_ten");
  await h.press(/^Try again$/);
  await MISS.frames(h, "from_ten");
  expect(h.buttons()).not.toContain("Let's do it together");
  h.unmount();
});

it("does not cross out the counters when a recalled fact is wrong", async () => {
  const h = renderActivity(skill.activities.frames, { params: { mode: "from_ten", subtrahendRange: [4, 4] } });
  await h.press(wrongNumber(h, "6"));
  expect(h.text()).not.toContain("4 and 6 make 10");
  expect(h.screen.queryByLabelText(/crossed out/)).toBeNull();
  h.unmount();
});

it("counts the lesson's own steps as the child's work, not as help", async () => {
  const h = renderActivity(skill.activities.facts, { params: { mode: "known_fact", minuendRange: [13, 13], subtrahendRange: [6, 6] } });
  await h.press(/^Helper fact 13 − (5|7)/);
  await h.press("7");
  expect(h.koda.count("learning.supportUsed")).toBe(0);
  h.unmount();
});

it("lets a child correct a written digit after a miss", async () => {
  const h = renderActivity(skill.activities.column, { params: { mode: "standard", minuendRange: [52, 52], subtrahendRange: [18, 18] } });
  await h.press("Exchange into the ones");
  await MISS.column(h, "standard");
  await h.press(/^Try again$/);
  for (const [place, value] of [["ones", "4"], ["tens", "3"]]) {
    fireEvent.change(h.screen.getByRole("textbox", { name: `${place} column` }), { target: { value } });
  }
  await h.press("Check");
  expect((h.koda.only("learning.answered").at(-1)!.args[0] as { correct: boolean }).correct).toBe(true);
  h.unmount();
});

it("keeps practice free of help after a miss", async () => {
  const h = renderActivity(skill.activities.bonds, { params: { practice: true, modes: ["part_unknown"], guide: { enabled: true } } });
  for (let i = 0; i < 2; i += 1) {
    await MISS.bonds(h, "part_unknown");
    expect(h.buttons()).not.toContain("Learn with an example");
    expect(h.buttons()).not.toContain("Let's do it together");
    await h.press(/^Try again$/);
  }
  h.unmount();
});
