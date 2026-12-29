import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { skill } from ".";
import { renderActivity, type ActivityHarness } from "../kit/testing";
import { teachingLessons } from "./internal/examples";
import { numberWord } from "./internal/data/multiplicationNumbers";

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

const MISS: Record<string, (h: ActivityHarness, mode: string) => Promise<void>> = {
  async groups(h, mode) {
    if (mode === "equal_or_not") return press(expected(h) === "equal" ? "No, one is different" : "Yes, all equal");
    if (mode === "groups_to_equation") return press(live(h).find((name) => name.includes(" = ") && name !== expected(h))!);
    if (mode === "factor_roles") {
      const [groups, each] = numbers(expected(h));
      await press(`Number ${each}`); await press(live(h).find((name) => /^counts the \w+: /.test(name))!);
      await press(`Number ${groups}`); await press(live(h).find((name) => /in each/.test(name))!);
      return press("Check");
    }
    if (mode === "make_groups") for (let guard = 0; guard < 60; guard += 1) {
      const open = live(h).find((name) => { const bin = /, holding (\d+) of (\d+)/.exec(name); return bin && bin[1] !== bin[2]; });
      if (!open) break;
      await press(/^Take one/); await press(live(h).find((name) => name.startsWith(open.split(",")[0] + ","))!);
    }
    if (mode === "repeated_addition") for (let guard = 0; guard < 12; guard += 1) {
      const open = live(h).find((name) => /^\w+ \d+, \d+ /.test(name) && !/counted/.test(name));
      if (!open) break;
      await press(open);
    }
    return press(wrong(h, /altogether$/));
  },
  async array(h, mode) {
    if (mode === "missing_dimension") {
      const add = live(h).find((name) => /^Add a (row|column)$/.test(name))!;
      const side = () => Number(h.screen.getAllByRole("img").map((img) => /^(\d+) rows? of (\d+)/.exec(img.getAttribute("aria-label") ?? "")).find(Boolean)![add.endsWith("row") ? 1 : 2]);
      await press(add);
      if (String(side()) === expected(h)) await press(add);
      return press("Check");
    }
    if (mode === "commute") {
      const before = count(h);
      // The array stays turned after a miss, so turning again only matters when it is not.
      for (let i = 0; i < 2 && count(h) === before; i += 1) {
        await press("Turn the array");
        await press(live(h).find((name) => !/^Turn/.test(name) && name !== expected(h) && /^(Yes|No)/.test(name))!);
      }
      return;
    }
    if (mode === "array_to_equation") {
      const right = expected(h).split(" and ");
      const picks = live(h).filter((name) => / × \d+ = /.test(name) && !right.includes(name)).slice(0, 2);
      for (const pick of picks) await press(pick);
      return press("Check");
    }
    if (mode === "build_array") {
      const [rows, cols] = numbers(h.text().match(/\d+ rows? of \d+|\d+ by \d+/)![0]);
      for (let i = 1; i < rows; i += 1) if (!h.text().includes(`${rows} rows${""}`) || count(h) === 0) await press("Add a row");
      if (count(h) === 0) for (let i = 1; i < cols; i += 1) await press("Add a column");
    }
    if (mode === "split_array") await press(live(h).find((name) => /^Cut after row/.test(name))!);
    return press(wrong(h, /squares$/));
  },
  async numberline(h, mode) {
    if (mode === "count_multiples") return press(live(h).find((name) => name.startsWith(expected(h) === "Yes" ? "No, " : "Yes, "))!);
    if (mode === "missing_hop") {
      // The hops stay after a miss, so one more could land on the answer.
      await press(count(h) % 2 === 0 ? /^Hop forward/ : /^Hop back/);
      return press("Check");
    }
    const before = count(h);
    for (let guard = 0; guard < 14; guard += 1) {
      await press(wrong(h, /^Land on/));
      if (count(h) > before) return;
      await press(/^Hop forward/);
    }
  },
  async facts(h, mode) {
    if (mode === "known_fact") for (const route of live(h).filter((name) => /^Use /.test(name))) {
      if (live(h).some((name) => /^\d+$/.test(name))) break;
      await press(route);
    }
    await press(wrong(h, /^\d+$/));
  },
  async table(h, mode) {
    if (mode === "pattern_hunt") {
      const [a] = numbers(h.text().match(/In the \d+ times row/)![0]);
      const right = expected(h).split(", ").map(Number);
      const row = live(h).filter((name) => name.startsWith(`${a} times `));
      await press(row.find((name) => !right.includes(numbers(name)[0] * numbers(name)[1]))!);
      return press("Check");
    }
    const right = mode === "commutative_pairs" ? numbers(expected(h)).reduce((x, y) => x * y) : Number(expected(h));
    await press(live(h).find((name) => /^\d+ times \d+$/.test(name) && numbers(name)[0] * numbers(name)[1] !== right)!);
  },
  async factors(h, mode) {
    if (mode === "prime_composite") {
      await press(/^Try 2\b/);
      return press(live(h).find((name) => name.endsWith(expected(h) === "Prime" ? "is composite" : "is prime"))!);
    }
    if (mode === "factor_pairs") {
      const value = numbers(expected(h)).slice(0, 2).reduce((x, y) => x * y);
      await press(live(h).find((name) => /^\d+$/.test(name) && value % Number(name) !== 0)!);
      return press("Check");
    }
    const step = () => live(h).filter((name) => /^(Multiply|Halve)/.test(name));
    for (const move of step()) if (step().includes(move)) await press(move);
    await press(wrong(h, /^\d+$/));
  },
  async chart(h, mode) {
    if (mode === "times_ten_hundred") {
      const goal = numbers(h.text().match(/\d+ × \d+/)![0]);
      await press("Move the digits one place left");
      if (goal[1] === 10) await press("Move the digits one place left");
      return press("Check");
    }
    // The whole answer is offered as a count too, and that many ones is right.
    await press(live(h).filter((label) => /^\d+ of them/.test(label) && String(numbers(label)[0]) !== expected(h)).at(-1)!);
    const places = live(h).filter((label) => /^(ones|tens|hundreds|thousands)$/.test(label));
    await press(places[0]);
    await press("Check");
    if (count(h) === 0 || lastCorrect(h)) throw new Error("picked the right place by luck");
  },
  async area(h, mode) {
    if (mode === "rect_area") return press(wrong(h, /squares$/));
    const pool = live(h).filter((name) => /^Put/.test(name));
    for (let i = 0; i < 6; i += 1) await press(pool[0]);
    await press("Check");
  },
  async column(h, mode) {
    if (mode === "two_digit") {
      for (const choice of live(h).filter((name) => /^The second row multiplies by/.test(name))) if (live(h).includes(choice)) await press(choice);
      for (const row of live(h).filter((name) => /, (empty|\d+)/.test(name))) { await press(row.replace(/, .*/, "") ? new RegExp("^" + row.replace(/, .*/, "").replace(/[+×]/g, "\\$&")) : row); await press(digit(h, "1")); }
      return press("Check");
    }
    for (let i = 0; i < 6; i += 1) await press(digit(h, "0"));
    await press("Check");
  },
  async estimate(h, mode) {
    if (mode === "reasonable") return press(live(h).find((name) => name.startsWith(expected(h) === "Yes" ? "No, " : "Yes, "))!);
    // Up twice is always past the nearest. Down is not: 13 stops at 10, which is right.
    for (const up of live(h).filter((name) => /^Round \d+ up$/.test(name))) { await press(up); await press(up); }
    await press("Check");
  },
  async story(h) { await press(wrong(h, /^\d+$/)); },
  async strategy(h) {
    const fits = expected(h).split(" / ");
    const labels = ["Split one", "Halve one", "Double, then", "Start one", "Use the square", "Count it in"];
    await press(live(h).find((name) => labels.some((label) => name.startsWith(label)) && !fits.includes(name))!);
  },
};
const digit = (h: ActivityHarness, n: string) => live(h).find((name) => name === n || name === `Digit ${n}` || name === `Type ${n}`)!;

const open = (lesson: Lesson, features?: Record<string, boolean>) => {
  const { play, guide, question } = lesson.params as { play: object; guide: object; question: Record<string, unknown> };
  return renderActivity(skill.activities[lesson.activity.split("/")[1]], {
    skillId: "multiplication", params: { ...question, play, guide } as Record<string, unknown>, features,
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
    // A hop count is said as the child hops; every other number is theirs to say.
    if (/^\d+$/.test(right) && !["missing_dimension", "missing_hop", "groups_unknown", "size_unknown"].includes(mode)) {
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
  const h = open(teachingLessons.find((lesson) => modeOf(lesson) === "tens")!, { learn_together: false });
  await MISS.facts(h, "tens");
  await press(/^Try again$/);
  await MISS.facts(h, "tens");
  expect(buttons().map(nameOf)).not.toContain("Let's do it together");
  h.unmount();
});

it("leaves the last landing for the child to say", async () => {
  const h = renderActivity(skill.activities.numberline, { params: { mode: "skip_count", steps: [5], hopRange: [3, 3] } });
  for (let i = 0; i < 3; i += 1) await press(/^Hop forward/);
  expect(h.text()).toContain("5 + 5 + 5 = ?");
  expect(said(h)).not.toContain(numberWord(15));
  await press("Land on 15");
  expect(h.text()).toContain("5 + 5 + 5 = 15");
  h.unmount();
});

it("counts the lesson's own steps as the child's work, not as help", async () => {
  const h = open(teachingLessons.find((lesson) => modeOf(lesson) === "known_fact")!);
  await MISS.facts(h, "known_fact");
  expect(h.koda.count("learning.supportUsed")).toBe(0);
  h.unmount();
});

it("keeps practice free of help after a miss", async () => {
  const h = renderActivity(skill.activities.facts, { params: { practice: true, modes: ["tens"], guide: { enabled: true } } });
  for (let i = 0; i < 2; i += 1) {
    await MISS.facts(h, "tens");
    expect(buttons().map(nameOf)).not.toContain("Learn with an example");
    expect(buttons().map(nameOf)).not.toContain("Let's do it together");
    await press(/^Try again$/);
  }
  h.unmount();
});
