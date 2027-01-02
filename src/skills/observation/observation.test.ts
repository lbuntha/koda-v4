import { afterEach, describe, expect, it } from "vitest";
import { PreferencesAPI } from "../../lib/preferences";
import { describeActivitySmoke, describeSkillContract, describeSkillLocales } from "../kit/testing";
import { THING_KINDS, TINTS, thingKey, type HuntSpec } from "../kit/world3d/hunt";
import { buildHunt } from "./activities/HiddenHunt";
import { to } from "./internal/i18n";
import { FAIR, PLACE_IDS } from "./internal/places";
import { skill } from ".";

describeSkillContract(skill);
/* The child chooses the place first; a lesson starts once they are there. */
describeActivitySmoke({
  ...skill,
  lessons: skill.lessons.map((lesson) => ({ ...lesson, params: { ...lesson.params, question: { ...(lesson.params as { question: object }).question, place: "angkor" } } })),
});
describeSkillLocales("observation", { complete: ["km"], source: { dir: "src/skills/observation", helper: "to" } });

describe("Hide and Seek", () => {
  afterEach(() => PreferencesAPI.update({ language: null }));

  it("asks 2 to 5 questions in every lesson", () => {
    for (const lesson of skill.lessons) {
      const steps = (lesson.params as { question: { steps: HuntSpec[] } }).question.steps;
      expect(steps.length, lesson.id).toBeGreaterThanOrEqual(2);
      expect(steps.length, lesson.id).toBeLessThanOrEqual(5);
    }
  });

  it("names every animal, hiding place and place in Khmer", () => {
    PreferencesAPI.update({ language: "km" });
    const khmer = /[ក-៿]/;
    const things = [...THING_KINDS, ...THING_KINDS.flatMap((kind) => (TINTS[kind] ?? []).map((tint) => thingKey({ kind, tint })))];
    for (const key of things) expect(to(`things.${key}`), key).toMatch(khmer);
    for (const id of PLACE_IDS) {
      expect(to(`places.${id}.name`)).toMatch(khmer);
      for (const pair of Object.keys(FAIR[id].easy)) expect(to(`nooks.${pair.split("@")[1]}`), pair).toMatch(khmer);
    }
  });

  it("does not hide an animal where it hid last time", () => {
    let last = new Map();
    for (let i = 0; i < 60; i++) {
      const { hunt } = buildHunt({ steps: [{ find: 3, show: "easy" }] }, "angkor", 1, Math.random, last);
      for (const h of hunt) expect(last.get(h.thing.kind)).not.toBe(h.nook);
      last = new Map(hunt.map((h) => [h.thing.kind, h.nook]));
    }
  });
});
