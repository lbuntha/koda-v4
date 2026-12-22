import { it, expect } from "vitest";
import { additionExample, teachingLessons } from "./internal/examples";
import { practiceForAge } from "./internal/practice";
import { buildQuestion as jump } from "./activities/JumpLine";
import { buildQuestion as story } from "./activities/StoryBoard";
import { lessons } from "./lessons.json";
import { skill } from ".";
import { workedExampleNarration } from "../kit/chrome/workedExample";

it("gives every method two distinct, recordable examples in both languages", () => {
  for (const lang of ["en", "km"]) {
    const lines = new Set(skill.voiceLines!(lang).map(l => l.text));
    for (const lesson of teachingLessons) {
      const mode = lesson.params.question.mode!;
      const first = additionExample(mode,lang);
      const second = additionExample(mode,lang,mode === "doubles" ? 3 : "alternate");
      expect(first.questionVisual, mode).not.toEqual(second.questionVisual);
      expect(lesson.params.question.questionsPerRound).toBeLessThanOrEqual(5);
      for (const e of [first,second]) {
        expect(JSON.stringify(e), mode).not.toMatch(/skills\.addition|undefined|NaN|\{\w+\}/);
        expect(e.readSteps).toBe(true);
        expect(lines.has(e.question)).toBe(true);
        expect(lines.has(workedExampleNarration(e))).toBe(true);
        if (lang === "km") expect(e.question).toMatch(/[ក-៿]/);
      }
    }
  }
});

it("keeps practice age-appropriate without dropping a method across the course", () => {
  const modes = new Set<string>();
  for (const lesson of lessons.filter(l=>l.params.question.practice)) {
    const setup = lesson.params.question;
    setup.modes!.forEach(m=>modes.add(m));
    for (let age=lesson.ageBand[0];age<=lesson.ageBand[1];age++) {
      const eligible = practiceForAge(setup,age).modes!;
      expect(eligible.length).toBeGreaterThan(0);
      for (const m of eligible) {
        expect(teachingLessons.find(t=>t.params.question.mode === m)!.ageBand[0],m).toBeLessThanOrEqual(age);
      }
    }
  }
  expect(modes.size).toBe(52);
});

it("keeps the same two-step story across both questions in practice", () => {
  const memory = {current:null};
  const { modes } = lessons.find(l=>l.id==="practice-story")!.params.question;
  const setup = { practice: true, modes };
  const first = story(setup,7,new Set(),memory);
  const second = story(setup,8,new Set(),memory);
  expect([first.step,second.step]).toEqual([1,2]);
  expect(first.text).toBe(second.text);
  expect(second.chips[0]).toBe(first.answer);
});

it("shows the real landing point for each bridge", () => {
  for(const mode of ["bridge_ten","bridge_hundred"] as const) {
    for(let i=1;i<=20;i++) {
      const q = jump({mode},i,new Set());
      expect(q.a + Number(q.expected)).toBe(q.sum);
      expect(q.sum % q.ticks).toBe(0);
    }
  }
});

it("starts printed mixed sets on the first mode and keeps paired problems in order", () => {
  const first = skill.activities.tray.worksheet!.build({practice:true,modes:["count_all","combine"]},0,new Set(),{current:null});
  expect(first).toMatchObject({mode:"count_all"});
  const memory = {current:null};
  const draw = skill.activities.story.worksheet!.build;
  const params = {mode:"multi_step"};
  const one = draw(params,0,new Set(),memory);
  const two = draw(params,1,new Set(),memory);
  expect(one).toMatchObject({step:1});
  expect(two).toMatchObject({step:2});
});
