import { act } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { skill } from ".";
import { PreferencesAPI } from "../../lib/preferences";
import { renderActivity } from "../kit/testing/renderActivity";
import { forgetGuideQuiet, quietGuide } from "../kit/round/useGuide";

const dice = skill.lessons.find(l => l.id === "quick-dice-patterns")!;
const en = {
  explanation: "Notice the groups.", correction: "Look again.", mistake: "Skipped a dot.",
  demonstration: "Find two dots.\nLook for another pair.", alternative: "Picture a domino.",
  encouragement: "You found a pattern!",
};
const km = { ...en, demonstration: "រកចំណុចពីរ។\nរកមួយគូទៀត។" };

afterEach(() => {
  forgetGuideQuiet();
  PreferencesAPI.update({ language: null });
});

async function play(coachMode = "ladder") {
  const loadGuidance = vi.fn(async () => [{ id: "pairs", version: 2, en, km }]);
  const lesson = { id: dice.id, title: dice.title, levelNumber: 4, loadGuidance };
  const h = renderActivity(skill.activities.subitize, {
    skillId: "counting", lesson, level: 4, settings: { coachMode },
    params: { ...dice.params, question: { display: "grid", countRange: [3, 6], flashMs: 1, questionsPerRound: 2 } },
  });
  await h.press(/^Show me$/);
  await h.settle(5);
  const expected = () => String((h.koda.only("learning.present").at(-1)!.args[0] as { expected: string }).expected);
  const wrong = h.buttons().find(b => /^\d+$/.test(b) && b !== expected())!;
  async function retry() {
    await h.press(new RegExp(`^${wrong}$`));
    await h.press(/^(Try again|Try on my own)$/);
  }
  return { h, retry, expected, loadGuidance };
}

it("layers bilingual published steps over the Counting lesson and keeps the next question independent", async () => {
  const { h, retry, expected, loadGuidance } = await play();
  expect(loadGuidance).not.toHaveBeenCalled();
  await retry();
  expect(h.text()).toContain("Try to see the pattern without counting.");
  await retry();
  expect(h.text()).toContain("Look closer");
  await retry();
  expect(h.text()).toContain("Find two dots.");
  act(() => { PreferencesAPI.update({ language: "km" }); });
  expect(h.text()).toContain("រកចំណុចពីរ។");
  act(() => { PreferencesAPI.update({ language: "en" }); });
  await h.press("Next step");
  expect(h.text()).toContain("Look for another pair.");
  await retry();
  expect(h.text()).toContain("Picture a domino.");
  expect(h.text()).not.toContain(en.mistake);
  await h.press(new RegExp(`^${expected()}$`));
  await h.press(/^Next$/);
  expect(h.text()).toContain("Your turn to try");
  expect(h.koda.count("learning.supportUsed")).toBe(4);
  expect(h.koda.count("learning.present")).toBe(2);
  expect(loadGuidance).toHaveBeenCalledWith("subitize_grid", "km");
  const aids = h.koda.only("learning.supportUsed").map(call => call.args[2]);
  expect(aids).toEqual([
    { language: "en", method: "hint" }, { language: "en", method: "context" },
    { language: "en", method: "demonstration", strategyId: "pairs", version: 2 },
    { language: "en", method: "alternative", strategyId: "pairs", version: 2 },
  ]);
  await h.press(/^Show me$/);
  await h.settle(5);
  await h.press(new RegExp(`^${expected()}$`));
  await h.press(/^Next$/);
  expect(h.koda.count("learning.completeLesson")).toBe(1);
  expect(h.results).toHaveLength(1);
  expect(h.koda.count("learning.supportUsed")).toBe(4);
});

it("respects a learner who has dismissed Counting coaching", async () => {
  quietGuide("counting");
  const { h, retry, loadGuidance } = await play();
  await retry();
  expect(loadGuidance).not.toHaveBeenCalled();
  expect(h.koda.count("learning.supportUsed")).toBe(0);
});

it("offers the published hint without marking help until the child opts in", async () => {
  const { h, retry } = await play("once");
  await retry();
  expect(h.koda.count("learning.supportUsed")).toBe(0);
  await h.press("Show me how");
  expect(h.text()).toContain("Try to see the pattern without counting.");
  expect(h.koda.count("learning.supportUsed")).toBe(1);
  await h.press("Got it");
  expect(h.koda.count("learning.supportUsed")).toBe(1);
});

it("opens a published explanation before a mistake without submitting an answer", async () => {
  const { h, loadGuidance } = await play();
  expect(loadGuidance).not.toHaveBeenCalled();
  await h.press("Lesson help");
  expect(h.text()).toContain(en.explanation);
  expect(h.koda.only("learning.supportUsed")[0].args[2]).toMatchObject({ method: "explanation", strategyId: "pairs" });
  await h.press("Got it");
  expect(h.text()).not.toContain(en.explanation);
  expect(h.koda.count("learning.supportUsed")).toBe(1);
  expect(h.koda.count("learning.answered")).toBe(0);
});

it("uses a bundled Counting hint if published guidance cannot be reached", async () => {
  const { h, loadGuidance } = await play();
  loadGuidance.mockRejectedValueOnce(new Error("offline"));
  await h.press("Lesson help");
  expect(h.text()).toContain("Try to see the pattern without counting.");
  expect(h.koda.only("learning.supportUsed")[0].args[2]).toEqual({ language: "en", method: "hint" });
});

it("keeps the previous hint closed when the child dismisses extra help", async () => {
  const { h, retry } = await play();
  await retry();
  await h.press("Lesson help");
  expect(h.text()).toContain(en.explanation);
  expect(h.koda.count("learning.supportUsed")).toBe(2);
  await h.press("Got it");
  expect(h.text()).not.toContain("Try to see the pattern without counting.");
  expect(h.koda.count("learning.supportUsed")).toBe(2);
  await retry();
  expect(h.text()).toContain("Look closer");
});

it("responds to retries, persistence and the next independent Counting answer", async () => {
  const { h, expected } = await play();
  const reaction = () => document.querySelector("[data-reaction]")?.getAttribute("data-reaction");
  const wrong = h.buttons().find(b => /^\d+$/.test(b) && b !== expected())!;
  await h.press(new RegExp(`^${wrong}$`));
  expect(reaction()).toBe("think");
  await h.press(/^(Try again|Try on my own)$/);
  await h.press(new RegExp(`^${wrong}$`));
  expect(reaction()).toBe("guide");
  await h.press(/^(Try again|Try on my own)$/);
  await h.press(new RegExp(`^${expected()}$`));
  expect(reaction()).toBe("cheer");
  await h.press(/^Next$/);
  await h.press(/^Show me$/);
  await h.settle(5);
  await h.press(new RegExp(`^${expected()}$`));
  expect(reaction()).toBe("nod");
  await h.press(/^Next$/);
  expect(h.koda.count("learning.completeLesson")).toBe(1);
});

it("cheers for a correct answer after a requested hint on the first attempt", async () => {
  const { h, expected } = await play();
  await h.press("Lesson help");
  await h.press("Got it");
  await h.press(new RegExp(`^${expected()}$`));
  expect(document.querySelector('[data-reaction="cheer"]')).toBeTruthy();
  expect(h.koda.count("learning.supportUsed")).toBe(1);
});
