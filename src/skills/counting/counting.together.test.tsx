import { act } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { skill } from ".";
import { renderActivity } from "../kit/testing/renderActivity";
import { forgetGuideQuiet } from "../kit/round/useGuide";

const dice = skill.lessons.find(l => l.id === "quick-dice-patterns")!;

afterEach(() => forgetGuideQuiet());

async function play(practice = false, features?: Record<string, boolean>) {
  const h = renderActivity(skill.activities.subitize, {
    skillId: "counting", features, lesson: { id: dice.id, title: dice.title, levelNumber: 4 }, level: 4,
    params: { ...dice.params, question: { display: "grid", countRange: [3, 6], flashMs: 1, questionsPerRound: 2, practice } },
  });
  await h.press(/^Show me$/);
  await h.settle(5);
  const expected = String((h.koda.only("learning.present").at(-1)!.args[0] as { expected: string }).expected);
  const wrong = h.buttons().find(b => /^\d+$/.test(b) && b !== expected)!;
  return { h, expected, wrong };
}

it("offers 'Let's look together' after the second wrong answer, not the first", async () => {
  const { h, wrong } = await play();
  await h.press(new RegExp(`^${wrong}$`));
  expect(h.buttons()).not.toContain("Count together");
  await h.press(/^Try again$/);
  await h.press(new RegExp(`^${wrong}$`));
  expect(h.buttons()).toContain("Count together");
  expect(h.buttons()).toContain("Try on my own");
});

it("walks the child through every dot in order, then lets them answer it themselves, with help noted", async () => {
  const { h, expected, wrong } = await play();
  await h.press(new RegExp(`^${wrong}$`));
  await h.press(/^Try again$/);
  await h.press(new RegExp(`^${wrong}$`));
  await h.press("Count together");

  // Only the glowing dot moves the count on; answers wait until every dot is counted.
  const choice = () => h.buttons().filter(b => /^\d+$/.test(b));
  expect(choice().length).toBeGreaterThan(0);
  await h.press("Not yet").catch(() => undefined);
  expect(h.buttons().filter(b => /^Dot \d+$/.test(b))).toEqual([]);
  for (let n = 1; n <= Number(expected); n += 1) await h.press("Tap the glowing dot");
  expect(h.buttons().filter(b => /^Dot \d+$/.test(b))).toHaveLength(Number(expected));
  expect(h.text()).not.toContain("Tap the glowing dot");

  // Koda said each number, then the total.
  const said = h.koda.only("speech.say").map(c => String(c.args[0]));
  expect(said).toContain("Let's count together. Tap each dot.");
  expect(said).toContain(`There are ${expected} dots. Now choose ${expected}.`);

  // Marked as help: a right answer now is "learned with help", not first try.
  expect(h.koda.only("learning.supportUsed").map(c => c.args[0])).toContain("walkthrough");
  await h.press(new RegExp(`^${expected}$`));
  expect(document.querySelector("[data-reaction]")?.getAttribute("data-reaction")).toBe("cheer");
  expect(h.text()).toContain(`We counted ${expected} together!`);
  expect(h.text()).not.toContain("Recognised instantly");
});

it("never offers it in practice, where the help is taken away", async () => {
  const { h, wrong } = await play(true);
  await h.press(new RegExp(`^${wrong}$`));
  await h.press(/^Try again$/);
  await h.press(new RegExp(`^${wrong}$`));
  expect(h.buttons()).not.toContain("Count together");
});

it("is not offered when the skill's \"Learn together\" switch is off", async () => {
  const { h, wrong } = await play(false, { learn_together: false });
  await h.press(new RegExp(`^${wrong}$`));
  await h.press(/^Try again$/);
  await h.press(new RegExp(`^${wrong}$`));
  expect(h.buttons()).not.toContain("Count together");
});

it("eases a bunched scatter apart so each dot can be tapped on its own", async () => {
  const { spreadPoints } = await import("./activities/SubitizingRush");
  const bunched = [{ x: 70, y: 30 }, { x: 72, y: 32 }, { x: 71, y: 35 }, { x: 30, y: 70 }];
  const spread = spreadPoints(bunched);
  // A 72-by-36 box (aspect 2): centres at least ~a dot apart, all inside.
  for (let i = 0; i < spread.length; i += 1) {
    expect(spread[i].x).toBeGreaterThanOrEqual(5);
    expect(spread[i].x).toBeLessThanOrEqual(95);
    for (let j = i + 1; j < spread.length; j += 1) {
      const d = Math.hypot((spread[i].x - spread[j].x) * 2, spread[i].y - spread[j].y);
      expect(d).toBeGreaterThan(30);
    }
  }
});

describe("ten-frame: count together", () => {
  const frame = (params: Record<string, unknown>, practice = false) =>
    renderActivity(skill.activities.tenframe, { skillId: "counting", level: 7, params: { questionsPerRound: 2, ...params, practice } });
  const said = (h: ReturnType<typeof frame>) => h.koda.only("speech.say").map(c => String(c.args[0]));
  const missTwice = async (h: ReturnType<typeof frame>, wrong: () => Promise<void>, again: RegExp) => {
    await wrong();
    await h.press(again);
    await wrong();
  };

  it("fill: empties the frame, glows one box at a time, then the child presses Check", async () => {
    const h = frame({ mode: "fill", targetRange: [6, 6] });
    await missTwice(h, () => h.press(/^Check$/), /^Try again$/);
    await h.press("Count together");
    expect(h.text()).toContain("Tap the glowing box");
    // Check waits until every box is counted.
    expect((h.screen.getByRole("button", { name: /^Check$/ }) as HTMLButtonElement).disabled).toBe(true);
    // A box that is not glowing does nothing.
    await h.press(/^Space 3\b/);
    expect(said(h)).not.toContain("three");
    for (let i = 1; i <= 6; i += 1) await h.press(new RegExp(`^Space ${i}, empty, fill this one next`));
    expect(said(h)).toContain("That is 6. Now press Check.");
    expect(h.koda.only("learning.supportUsed").map(c => c.args[0])).toContain("walkthrough");
    await h.press(/^Check$/);
    expect(h.text()).toContain("Great counting");
  });

  it("make 10: counts the empty boxes, and that count is the answer", async () => {
    const h = frame({ mode: "complement", initialRange: [7, 7] });
    await missTwice(h, () => h.press(/^1$/), /^Try again$/);
    await h.press("Count together");
    for (let i = 8; i <= 10; i += 1) await h.press(new RegExp(`^Space ${i}, empty, fill this one next`));
    expect(said(h)).toEqual(expect.arrayContaining(["one", "two", "three", "3 empty boxes. Now choose 3."]));
    await h.press(/^3$/);
    expect(h.text()).toContain("Great counting");
  });

  it("teen numbers: counts on from ten in the second frame", async () => {
    const h = frame({ mode: "teen", teenRange: [13, 13] });
    await missTwice(h, () => h.press(/^Check Teen Number$/), /^Try again$/);
    await h.press("Count together");
    for (let i = 1; i <= 3; i += 1) await h.press(new RegExp(`^Space ${i}, empty, fill this one next`));
    expect(said(h)).toEqual(expect.arrayContaining(["11", "12", "13", "Ten and 3 make 13. Now press Check."]));
    await h.press(/^Check Teen Number$/);
    expect(h.text()).toContain("Great counting");
  });

  it("is never offered in practice", async () => {
    const h = frame({ mode: "fill", targetRange: [6, 6] }, true);
    await h.press(/^Check$/);
    await h.press(/^Try again$/);
    await h.press(/^Check$/);
    expect(h.buttons()).not.toContain("Count together");
  });
});

describe("missing number: read together", () => {
  it("reads each number with the child, names the rule, and never says the answer", async () => {
    const h = renderActivity(skill.activities.numberline, {
      skillId: "counting", level: 12,
      params: { mode: "missing", steps: [5], seqLength: 5, startRange: [10, 10], reverseStartRange: [60, 60], missingIndexRange: [2, 2], questionsPerRound: 2 },
    });
    const q = h.koda.only("learning.present").at(-1)!.args[0] as { expected: string };
    const answer = q.expected;
    const choices = () => (h.screen.getAllByRole("button") as HTMLButtonElement[])
      .filter(b => !b.disabled && /^\d+$/.test(b.textContent?.trim() ?? ""));
    const wrong = choices().find(b => b.textContent?.trim() !== answer)!.textContent!.trim();
    const pick = async (n: string) => { await act(async () => { choices().find(b => b.textContent?.trim() === n)!.click(); }); };
    await pick(wrong);
    await h.press(/^Try again$/);
    await pick(wrong);
    await h.press("Count together");
    expect(h.text()).toContain("Tap the glowing number");
    // The answer waits until every number has been read.
    expect(choices().some(b => b.textContent?.trim() === answer)).toBe(false);
    for (let i = 0; i < 4; i += 1) await h.press(/Tap the glowing number$/);
    const said = h.koda.only("speech.say").map(c => String(c.args[0]));
    expect(said.some(s => /^It goes (up|down) by 5 each time\. Which number is missing\?$/.test(s))).toBe(true);
    expect(said).not.toContain(answer);
    await pick(answer);
    expect(h.text()).toContain("Great counting");
  });
});

describe("comparing two groups: count together", () => {
  it("a wrong answer never gives the counts or the answer away", async () => {
    const h = renderActivity(skill.activities.orbit, {
      skillId: "counting", level: 3,
      params: { mode: "compare", countRange: [3, 8], compareModes: ["A_MORE"], biasedRange: [5, 5], diffRange: [2, 2], questionsPerRound: 2 },
    });
    await h.press(/^Right has more$/);
    expect(h.text()).toContain("Count each group one by one, then compare.");
    expect(h.text()).not.toMatch(/Left has \d|Right has \d|on the left|The same!/);
  });


  it("counts the left group, then the right, each from one, then the child chooses", async () => {
    const h = renderActivity(skill.activities.orbit, {
      skillId: "counting", level: 3,
      params: { mode: "compare", countRange: [3, 8], compareModes: ["A_MORE"], biasedRange: [5, 5], diffRange: [2, 2], questionsPerRound: 2 },
    });
    const right = /^Left has more$/;
    await h.press(/^Right has more$/);
    await h.press(/^Try again$/);
    await h.press(/^Same!$/);
    await h.press("Count together");
    expect((h.screen.getByRole("button", { name: right }) as HTMLButtonElement).disabled).toBe(true);
    let taps = 0;
    while (h.screen.queryAllByRole("button", { name: /Tap the glowing one$/ }).length && taps < 20) {
      await act(async () => { h.screen.getAllByRole("button", { name: /Tap the glowing one$/ })[0].click(); });
      taps += 1;
    }
    const said = h.koda.only("speech.say").map(c => String(c.args[0]));
    const left = said.find(s => /^\d+ on the left\.$/.test(s));
    const rightSide = said.find(s => /^\d+ on the right\.$/.test(s));
    expect(said).toContain("Now choose.");
    const a = Number(/^(\d+)/.exec(left!)![1]);
    const b = Number(/^(\d+)/.exec(rightSide!)![1]);
    expect(taps).toBe(a + b);
    expect(a).toBeGreaterThan(b);
    // The right side starts again from one.
    expect(said.filter(s => s === "one")).toHaveLength(2);
    await h.press(right);
    expect(h.text()).toContain("Great counting");
  });
});

describe("base-10: build together", () => {
  it("adds the tens with the child, then leaves the ones and Check to the child", async () => {
    const h = renderActivity(skill.activities.base10, {
      skillId: "counting", level: 13,
      params: { targetRange: [23, 23], bundleOnes: true, questionsPerRound: 2 },
    });
    await h.press(/^Check$/);
    await h.press(/^Try again$/);
    await h.press(/^Check$/);
    await h.press("Build together");
    expect((h.screen.getByRole("button", { name: /^Check$/ }) as HTMLButtonElement).disabled).toBe(true);
    await h.press(/Tap the glowing plus$/);
    await h.press(/Tap the glowing plus$/);
    const said = h.koda.only("speech.say").map(c => String(c.args[0]));
    expect(said).toEqual(expect.arrayContaining(["1 ten", "2 tens", "Now you add the ones, then press Check."]));
    // Only place words are spoken; the child still does the ones.
    expect(said.some(s => /23/.test(s))).toBe(false);
    for (let i = 0; i < 3; i += 1) await h.press(/^One more Ones$/i);
    await h.press(/^Check$/);
    expect(h.text()).toContain("Great counting");
    expect(h.koda.only("learning.supportUsed").map(c => c.args[0])).toContain("walkthrough");
  });
});

it("lists every together line for Voice Studio, translated in English and Khmer", async () => {
  const { countingVoiceLines } = await import("./internal/voiceLines");
  for (const lang of ["en", "km"]) {
    const lines = countingVoiceLines(lang);
    expect(lines.filter(l => /skills\.counting|\{/.test(l.text) || /skills\.counting|\{/.test(l.base))).toEqual([]);
  }
  const km = countingVoiceLines("km").map(l => l.base);
  for (const line of ["Let's count together. Tap each dot.", "3 on the left.", "Now choose.", "1 ten", "2 tens",
    "It goes up by 5 each time. Which number is missing?", "Ten and 4 make 14. Now press Check."]) {
    expect(km).toContain(line);
  }
});

describe("personal: together remembers the child", () => {
  it("records 'together' as a teaching method, so the child's teaching memory learns whether it helped", async () => {
    const { h, expected, wrong } = await play();
    await h.press(new RegExp(`^${wrong}$`));
    await h.press(/^Try again$/);
    await h.press(new RegExp(`^${wrong}$`));
    await h.press("Count together");
    const use = h.koda.only("learning.supportUsed").find(c => c.args[0] === "walkthrough")!;
    expect(use.args[2]).toEqual({ strategyId: "together", language: "en", method: "together" });
    for (let n = 1; n <= Number(expected); n += 1) await h.press("Tap the glowing dot");
  });

  it("offers it after the first wrong answer to a child it has helped before in this lesson", async () => {
    const h = renderActivity(skill.activities.subitize, {
      skillId: "counting", level: 4,
      lesson: { id: dice.id, title: dice.title, levelNumber: 4, togetherSooner: true },
      params: { ...dice.params, question: { display: "grid", countRange: [3, 6], flashMs: 1, questionsPerRound: 2 } },
    });
    await h.press(/^Show me$/);
    await h.settle(5);
    const answer = String((h.koda.only("learning.present").at(-1)!.args[0] as { expected: string }).expected);
    const wrong = h.buttons().find(b => /^\d+$/.test(b) && b !== answer)!;
    await h.press(new RegExp(`^${wrong}$`));
    expect(h.buttons()).toContain("Count together");
  });
});
