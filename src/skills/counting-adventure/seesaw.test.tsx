import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderActivity, type ActivityHarness } from "../kit/testing";
import { skill } from ".";
import lessons from "./lessons.json";
import voice from "./voice.json";
import { buildSeesawQuestion, seesawHints, seesawProof } from "./activities/SeesawRound";

/* Seesaw Park on the flat picture (jsdom has no WebGL): count if you like, then say which side has more. */

const lesson = lessons.lessons.find((l) => l.params.place === "seesaw")!;
const setup = lesson.params.question as Parameters<typeof buildSeesawQuestion>[0];

async function open() {
  const h = renderActivity(skill.activities.count, { params: lesson.params, settings: { praiseMs: 0 }, features: { adventure_trail: false } });
  await h.press("Let's start!");
  return h;
}
const bunnies = (h: ActivityHarness, side: "Left" | "Right") => h.screen.queryAllByRole("button", { name: new RegExp(`^${side} side, bunny \\d+$`) });
const click = (el: HTMLElement) => act(async () => el.click());
const right = (h: ActivityHarness) => {
  const [l, r] = [bunnies(h, "Left").length, bunnies(h, "Right").length];
  return l === r ? "The same" : l > r ? "Left side" : "Right side";
};
const answers = (h: ActivityHarness) => h.koda.only("learning.answered").map((c) => c.args[0] as { correct?: boolean; given?: string; expected?: string; errorKind?: string });

describe("Seesaw Park", () => {
  it("plays all five questions; counting first is never forced", async () => {
    const h = await open();
    const given: string[] = [];
    for (let q = 0; q < 5; q++) {
      given.push(right(h));
      await h.press(right(h));
      await h.settle(50);
      if (h.buttons().includes("Next")) await h.press("Next");
      await h.settle(1500);
    }
    expect(answers(h)).toHaveLength(5);
    expect(answers(h).every((a) => a.correct)).toBe(true);
    expect(given.slice(1)).toContain("The same");
    expect(h.results).toHaveLength(1);
    h.unmount();
  }, 45_000);

  it("counts each side by itself, and says so when one was counted already", async () => {
    const h = await open();
    await click(bunnies(h, "Left")[0]);
    await click(bunnies(h, "Left")[0]);
    await click(bunnies(h, "Right")[0]);
    expect(h.buttons()).toEqual(expect.arrayContaining(["Left side, counted 1", "Left side, counted 2", "Right side, counted 1"]));
    await h.press("Left side, counted 1");
    expect(h.text()).toContain("You already counted that one.");
    expect(h.koda.count("learning.answered")).toBe(0);
    await h.press(/start over/i);
    expect(h.buttons().some((b) => b.includes("counted"))).toBe(false);
    h.unmount();
  });

  it("a wrong side: does not give the answer, pairs them up, and asks again", async () => {
    const h = await open();
    const good = right(h); // question 1 is never "the same"
    const wrong = good === "Left side" ? "Right side" : "Left side";
    await h.press(wrong);
    expect(answers(h)[0]).toMatchObject({ correct: false, errorKind: "reversed" });
    expect(h.text()).toContain("Let's give each bunny a partner.");
    expect(h.text()).not.toMatch(/is more than/);
    await h.press(/try again/i);
    await h.settle(100);
    expect(bunnies(h, "Left")).toHaveLength(0); // in pairs now
    await h.press(wrong);
    expect(h.text()).toContain("Look at the pairs.");
    await h.press(/try again/i);
    await h.settle(100);
    await h.press(good);
    await h.settle(50);
    expect(answers(h).at(-1)).toMatchObject({ correct: true });
    h.unmount();
  });

  it("hints say what to do next, never which side has more", () => {
    for (let i = 1; i <= 5; i++) {
      const q = buildSeesawQuestion(setup, i, i === 4);
      const { left, right: r } = q.groups;
      const at = (l: number, n: number, paired = false) => seesawHints(q, { left: l, right: n }, paired, "tip").join(" ");
      expect(at(0, 0)).toContain("left side first");
      expect(at(left, 0)).toContain("right side");
      for (const text of [at(0, 0), at(left, 0), at(left, r), at(left, r, true)]) expect(text).not.toMatch(/\d|has more/);
    }
    expect(seesawHints({ ...buildSeesawQuestion(setup, 1, false), practice: true }, { left: 0, right: 0 }, false)).toEqual([]);
  });

  it("every proof line a question can say is on the recording list", () => {
    const even = voice.templates.find((t) => t.text.includes("They are the same"))!;
    for (let i = 1; i <= 5; i++) for (let k = 0; k < 120; k++) {
      const q = buildSeesawQuestion(setup, i, i > 1 && k % 3 === 0);
      const line = seesawProof(q.groups);
      if (q.answer === "same") expect(even.values).toContain(q.groups.left);
      else expect(voice.phrases).toContain(line);
    }
  });
});
