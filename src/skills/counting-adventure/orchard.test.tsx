import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderActivity, type ActivityHarness } from "../kit/testing";
import { skill } from ".";
import lessons from "./lessons.json";
import { buildOrchardQuestion, orchardHints } from "./activities/OrchardRound";

/* Orchard, played on the flat picture (jsdom has no WebGL): pick, "All picked!", say how many. */

const lesson = lessons.lessons.find((l) => l.params.place === "orchard")!;
const setup = lesson.params.question as Parameters<typeof buildOrchardQuestion>[0];

async function open(features?: Record<string, boolean>) {
  const h = renderActivity(skill.activities.count, { params: lesson.params, settings: { praiseMs: 0 }, features: { adventure_trail: false, ...features } });
  await h.press("Let's start!");
  return h;
}
const mangoes = (h: ActivityHarness) => h.screen.queryAllByRole("button", { name: /^Mango \d+$/ });
const click = (el: HTMLElement) => act(async () => el.click());
async function pickAll(h: ActivityHarness) {
  const all = mangoes(h);
  for (const m of all) await click(m);
  return all.length;
}
const answers = (h: ActivityHarness) => h.koda.only("learning.answered").map((c) => c.args[0] as { correct?: boolean; given?: string; expected?: string; errorKind?: string });

describe("Orchard", () => {
  it("plays all five questions; the child gives the number each time", async () => {
    const h = await open();
    for (let q = 0; q < 5; q++) {
      const n = await pickAll(h);
      await h.press("All picked!");
      await h.press(String(n));
      await h.settle(50);
      if (h.buttons().includes("Next")) await h.press("Next");
      await h.settle(1500);
    }
    expect(answers(h)).toHaveLength(5);
    expect(answers(h).every((a) => a.correct)).toBe(true);
    expect(h.results).toHaveLength(1);
    h.unmount();
  }, 45_000);

  it("All picked! with a mango left: shows where to look, and is not a wrong answer", async () => {
    const h = await open();
    const all = mangoes(h);
    for (const m of all.slice(0, -1)) await click(m);
    await h.press("All picked!");
    expect(h.text()).toContain("Is one still on a tree?");
    expect(h.koda.count("learning.answered")).toBe(0);
    await click(mangoes(h)[0]);
    await h.press("All picked!");
    expect(h.text()).toContain("How many mangoes?");
    h.unmount();
  });

  it("a wrong number: says so without the answer, counts together, and asks again", async () => {
    const h = await open();
    const n = await pickAll(h);
    await h.press("All picked!");
    const wrong = h.buttons().find((b) => /^\d+$/.test(b) && Number(b) !== n)!;
    await h.press(wrong);
    expect(answers(h)[0]).toMatchObject({ correct: false, given: wrong, expected: String(n) });
    expect(h.text()).toContain("Let's count them together.");
    expect(h.text()).not.toContain(`${n} mangoes`);
    await h.press(/try again/i);
    await h.settle(100);
    await h.press(String(n));
    await h.settle(50);
    expect(answers(h).at(-1)).toMatchObject({ correct: true });
    h.unmount();
  });

  it("Start over puts every mango back", async () => {
    const h = await open();
    const before = mangoes(h).length;
    await click(mangoes(h)[0]);
    expect(mangoes(h)).toHaveLength(before - 1);
    await h.press(/start over/i);
    expect(mangoes(h)).toHaveLength(before);
    h.unmount();
  });

  it("gets harder: more trees, hidden mangoes, then no help with the numbers", () => {
    const qs = [1, 2, 3, 4, 5].map((i) => buildOrchardQuestion(setup, i));
    expect(qs.map((q) => q.layout.trees.length)).toEqual([1, 2, 2, 3, 3]);
    expect(qs.map((q) => Boolean(q.step.numbers))).toEqual([true, true, true, false, false]);
    expect(qs[4].step.silent).toBe(true);
    for (const q of qs) {
      expect(q.choices).toContain(q.count);
      for (const asking of [true, false]) for (const hint of orchardHints(q, asking, "tip")) expect(hint).not.toMatch(/\d/);
    }
  });
});
