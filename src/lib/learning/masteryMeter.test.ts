import { expect, it } from "vitest";
import { masteryMeter, meterAfter, type ConceptMastery } from "./mastery";

const m = (over: Partial<ConceptMastery>): ConceptMastery => ({
  conceptKey: "c", status: "learning", firstTryAccuracy: 0, questionsAnswered: 0, lessonsCompleted: 0,
  supportRate: 0, averageResponseMs: 0, daysPractised: 0, topErrors: [], ...over,
});

it("fills from Learning to Getting good to Mastered", () => {
  expect(masteryMeter(m({ status: "not-started" }))).toEqual({ value: 0, stage: "learning" });
  expect(masteryMeter(m({ questionsAnswered: 4 })).stage).toBe("learning");
  expect(masteryMeter(m({ status: "practising", firstTryAccuracy: 0.85, questionsAnswered: 10 }))).toEqual({ value: 95, stage: "growing" });
  expect(masteryMeter(m({ status: "mastered" }))).toEqual({ value: 100, stage: "mastered" });
});

it("shows a struggling child as learning, and never lowers the bar on the finish card", () => {
  expect(masteryMeter(m({ status: "struggling", questionsAnswered: 10 })).stage).toBe("learning");
  const before = m({ status: "practising", firstTryAccuracy: 0.8, questionsAnswered: 10 });
  const worse = m({ status: "practising", firstTryAccuracy: 0.6, questionsAnswered: 15 });
  const shown = meterAfter(before, worse);
  expect(shown.value).toBe(shown.from);
  expect(meterAfter(m({ questionsAnswered: 2 }), before).value).toBeGreaterThan(meterAfter(m({ questionsAnswered: 2 }), before).from);
});
