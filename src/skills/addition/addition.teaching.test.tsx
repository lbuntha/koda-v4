import { act } from "@testing-library/react";
import { methodTiles } from "./internal/teaching";
import { expect, it } from "vitest";
import { skill } from ".";
import { additionExample, teachingLessons } from "./internal/examples";
import { pacedQuestion } from "./internal/pace";
import { renderActivity } from "../kit/testing/renderActivity";

HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
HTMLDialogElement.prototype.close ??= function () { this.open = false; };

it("provides three illustrated steps and voice copy for each teaching lesson in both languages", () => {
  expect(teachingLessons).toHaveLength(52);
  for (const lang of ["en", "km"]) {
    const lines = skill.voiceLines!(lang);
    for (const { params } of teachingLessons) {
      const example = additionExample(params.question.mode!, lang);
      expect(example.steps).toHaveLength(3);
      expect(example.solution).toBeTruthy();
      for (const step of example.steps!) {
        expect(step.visual).toBeTruthy();
        expect(step.text).not.toContain("skills.addition");
        if (lang === "km") expect(step.text).toMatch(/[ក-៿]/);
        expect(lines.some(line => line.text === step.text)).toBe(true);
      }
    }
  }
});

it("keeps only the selected question in the repeat history", () => {
  for (const pace of [-1, 1] as const) {
    const seen = new Set<string>();
    const values = [3, 9];
    const q = pacedQuestion({}, pace, seen, used => {
      const sum = values.shift()!;
      used.add(String(sum));
      return { sum, id: String(sum), taskKind: "add" };
    });
    expect(q.sum).toBe(pace === 1 ? 9 : 3);
    expect([...seen]).toEqual([q.id]);
  }
});

it.each([true, false])("honours learn_together=%s after two retries", async enabled => {
  const h = renderActivity(skill.activities.facts, {
    skillId: "addition", features: { learn_together: enabled },
    params: { mode: "doubles", nRange: [3, 3], guide: { enabled: true } },
  });
  for (let i = 0; i < 2; i++) {
    await h.press("Digit 1");
    await h.press("Check");
    expect(h.text()).not.toContain("3 and 3 is 6");
    expect(h.text()).toContain("Count the top row.");
    if (!i) {
      const retryExample = h.screen.getAllByRole("button", { name: "Learn with an example" }).at(-1)!;
      act(() => retryExample.click());
      const dialog = h.screen.getByRole("dialog");
      expect(dialog.textContent).toContain("4 + 4 = 8");
      expect(dialog.textContent).not.toContain("3 + 3 = 6");
      await h.press("Now you try");
    }
  }
  expect(h.buttons().includes("Let's do it together")).toBe(enabled);
  if (!enabled) return;
  await h.press("Let's do it together");
  for (let i = 0; i < 6; i++) {
    expect(h.buttons()).not.toContain("Digit 6");
    await h.press("Tap the glowing dot");
  }
  expect(h.koda.only("speech.say").map(c => c.args[0])).not.toContain("six");
  expect(h.buttons()).toContain("Digit 6");
  expect(h.koda.only("learning.supportUsed").some(c => c.args[0] === "walkthrough")).toBe(true);
});

it("walks through the child's own numbers without filling in the final answer", () => {
  expect(methodTiles("cascade", [186, 127])).toEqual(["6 + 7", "8 + 2 + 1", "1 + 1 + 1"]);
  expect(methodTiles("compatible", [1, 3, 6, 7, 4])).toEqual([3, 7, 6, 4, 1]);
  expect(methodTiles("part_unknown", [4, 9])).toEqual([4, "+ ? = 9"]);
  expect(methodTiles("compensate", [25, 19])).toEqual(["25 + 20", "− 1"]);
});

it("keeps the worked double different from the live question in both languages", () => {
  for (const language of ["en", "km"]) {
    const lines = skill.voiceLines!(language).map(line => line.text);
    for (let n = 1; n <= 10; n++) {
      const example = additionExample("doubles", language, n);
      expect(example.questionVisual).not.toBe(`${n} + ${n} = ?`);
      expect(lines).toContain(example.question);
      for (const step of example.steps!) expect(lines).toContain(step.text);
    }
  }
});

it("keeps doubles practice independent after two errors", async () => {
  const h = renderActivity(skill.activities.facts, {
    skillId: "addition", params: { mode: "doubles", nRange: [4, 4], practice: true },
  });
  for (let i = 0; i < 2; i++) {
    await h.press("Digit 7");
    await h.press("Check");
    expect(h.buttons()).not.toContain("Learn with an example");
    expect(h.buttons()).not.toContain("Let's do it together");
    expect(h.text()).not.toContain("Count the top row.");
    await h.press(/^Try again$/);
  }
});
