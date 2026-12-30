import { beforeEach, describe, expect, it } from "vitest";
import { CoinLedger, mergeCoinCounters } from "./coinLedger";
import { alreadyMastered, payFor, earnFor, earnPlanDone, earnPlanIfDone, earnStreakPrize, gradeFit, installCoinEarner } from "./coinEarner";
import { CoinsAPI } from "./coins";
import { ScoringAPI } from "./scoring";
import type { LearningEvent } from "./learning/events";
import { coinsForCompletedLesson } from "./learning/lessonCoins";
import { setActiveLearner } from "./learning/learningLog";
import { LessonTracker } from "./learning/tracker";
import { saveLearningGrade } from "./learningGrade";

/*
 * The coin wallet and the one function that pays it. Defaults: a 3★ round pays
 * 10, 2★ 7, 1★ 4; below grade ×0.5, above ×1.5; books 1 per 2 pages (5–20);
 * 120 a day; welcome gift 50; first round of the day +5; plan done +20.
 */

const DAY = "2026-12-07";
const at = new Date(`${DAY}T09:00:00`);

const round = (stars: number, extra: Partial<LearningEvent> = {}): LearningEvent =>
  ({ type: "lesson_completed", learnerId: "mia", skillId: "addition", lessonId: "l1", stars, ...extra }) as LearningEvent;
const book = (pageCount: number): LearningEvent =>
  ({ type: "reading_finished", learnerId: "mia", skillId: "koda-library", readId: "b1", pageCount }) as LearningEvent;

beforeEach(() => {
  localStorage.clear();
  CoinsAPI.reset();
  ScoringAPI.reset();
});

describe("the coin wallet", () => {
  it("is 0 for a child who has never earned, with nothing to set up", () => {
    expect(CoinLedger.balance("mia")).toBe(0);
    expect(CoinLedger.history("mia")).toEqual([]);
  });

  it("adds another device's coins instead of keeping the larger", () => {
    CoinLedger.earn("mia", { coins: 30, why: "round" });
    localStorage.setItem("koda_coin_device_v1__mia:tablet-1", JSON.stringify({ earned: 20, spent: 5 }));
    expect(CoinLedger.balance("mia")).toBe(45);
  });

  it("never shows a balance below 0, and refuses a spend it cannot cover", () => {
    CoinLedger.earn("mia", { coins: 10, why: "round" });
    expect(CoinLedger.spend("mia", 11, "freeze")).toBe(false);
    localStorage.setItem("koda_coin_device_v1__mia:tablet-1", JSON.stringify({ earned: 0, spent: 40 }));
    expect(CoinLedger.balance("mia")).toBe(0);
  });

  it("merges two copies of one record by the larger figures and joined bonuses", () => {
    const m = mergeCoinCounters(
      { earned: 50, spent: 0, days: { [DAY]: 30 }, paid: { welcome: "*" } },
      { earned: 40, spent: 10, days: { [DAY]: 40 }, paid: { [`firstRound:${DAY}`]: DAY } },
    );
    expect(m).toMatchObject({ earned: 50, spent: 10, days: { [DAY]: 40 }, paid: { welcome: "*", [`firstRound:${DAY}`]: DAY } });
  });
});

describe("paying for learning", () => {
  it("pays the welcome gift once, the round, and the first-round bonus once a day", () => {
    expect(earnFor(round(3), at)).toMatchObject({ coins: 65, base: 10, welcome: 50, firstRound: 5 });
    expect(earnFor(round(2), at)).toMatchObject({ coins: 7, welcome: 0, firstRound: 0 });
    expect(CoinLedger.balance("mia")).toBe(72);
  });

  it("pays a welcome gift of 0 when Admin sets it so", () => {
    CoinsAPI.update({ welcomeGift: 0 });
    expect(earnFor(round(3), at)?.coins).toBe(15);
  });

  it("pays by grade fit: an easy round half, a stretch half again", () => {
    saveLearningGrade("mia", 3); // age 9
    CoinsAPI.update({ welcomeGift: 0, firstRound: 0 });
    expect(earnFor(round(3, { ageBand: [5, 7] }), at)?.base).toBe(5);
    expect(earnFor(round(3, { ageBand: [8, 10] }), at)?.base).toBe(10);
    expect(earnFor(round(3, { ageBand: [11, 13] }), at)?.base).toBe(15);
  });

  it("reads grade fit as 'at' with no grade or no age band", () => {
    expect(gradeFit([5, 7], null)).toBe("at");
    expect(gradeFit(undefined, 4)).toBe("at");
  });

  it("pays a book by pages, inside 5–20", () => {
    CoinsAPI.update({ welcomeGift: 0, firstRound: 0 });
    expect(earnFor(book(4), at)?.base).toBe(5);
    expect(earnFor(book(24), at)?.base).toBe(12);
    expect(earnFor(book(80), at)?.base).toBe(20);
  });

  describe("a book with questions", () => {
    let n = 0;
    const base = { learnerId: "ana", skillId: "koda-library", lessonId: "rain@1" };
    const read = (extra: Partial<LearningEvent> = {}) => ({ ...base, id: `r${++n}`, type: "reading_finished", activityId: "reading", readId: `r${n}`, pageCount: 20, quiz: true, rushed: false, ...extra }) as LearningEvent;
    const quiz = (stars: number, extra: Partial<LearningEvent> = {}) => ({ ...base, id: `q${++n}`, type: "lesson_completed", activityId: "passage", stars, ...extra }) as LearningEvent;
    const worth = (e: LearningEvent, history: LearningEvent[] = []) => payFor(e, null, CoinsAPI.current(), ScoringAPI.current(), false, history)?.coins ?? 0;

    it("pays a little for reading and most for its answers, and in all what it did", () => {
      const r = read();
      expect(worth(r)).toBe(3);
      expect(worth(quiz(3), [r])).toBe(17);
      expect(worth(quiz(1), [r])).toBeLessThan(9);
    });

    it("pays nothing for a book tapped through, and only the answers after one", () => {
      const tapped = read({ rushed: true } as Partial<LearningEvent>);
      expect(worth(tapped)).toBe(0);
      expect(worth(quiz(3), [tapped])).toBe(10);
      expect(worth(read(), [tapped])).toBe(3);
    });

    it("pays less each time the same book is read, but every child and book starts whole", () => {
      const first = [read(), quiz(3)];
      expect(worth(quiz(3), first)).toBe(9);
      expect(worth(quiz(3, { lessonId: "rain@2" }), [...first, quiz(3)])).toBe(4);
      expect(worth(quiz(3, { lessonId: "moon@1" }), first)).toBe(10);
      expect(worth(read({ learnerId: "bo" }), first)).toBe(3);
    });
  });

  it("stops rounds at the daily cap, counted across devices", () => {
    CoinsAPI.update({ welcomeGift: 0, firstRound: 0 });
    localStorage.setItem("koda_coin_device_v1__mia:tablet-1", JSON.stringify({ earned: 115, days: { [DAY]: 115 } }));
    expect(earnFor(round(3), at)).toMatchObject({ base: 5, capped: true });
    expect(earnFor(round(3), at)).toMatchObject({ base: 0, capped: true });
  });

  it("reports the capped payment for the completed round without paying on a second read", () => {
    const learner = "finish-screen";
    const stop = installCoinEarner();
    setActiveLearner({ id: learner });
    try {
      CoinsAPI.update({ dailyCap: 10, welcomeGift: 0, firstRound: 0 });
      CoinLedger.earn(learner, { coins: 7, why: "round", cap: 10 });
      const tracker = new LessonTracker({
        skillId: "addition",
        activityId: "count",
        lessonId: "result-payment",
        conceptKey: "counting",
      });
      tracker.startLesson("path");
      const event = tracker.completeLesson({ stars: 2 });
      expect(coinsForCompletedLesson(event)).toBe(3);
      expect(coinsForCompletedLesson(event)).toBe(3);
      expect(coinsForCompletedLesson(tracker.completeLesson({ stars: 2 }))).toBe(0);
      expect(CoinLedger.balance(learner)).toBe(10);
    } finally {
      stop();
      setActiveLearner(null);
    }
  });

  it("pays nothing for a 0-star round, a preview, or when coins are off", () => {
    expect(earnFor(round(0), at)).toBeNull();
    expect(earnFor(round(3, { entry: "preview" }), at)).toBeNull();
    CoinsAPI.update({ enabled: false });
    expect(earnFor(round(3), at)).toBeNull();
    expect(CoinLedger.balance("mia")).toBe(0);
  });

  it("pays the plan bonus when the last step is finished, without Home being opened", () => {
    const plan = {
      day: DAY,
      createdAt: `${DAY}T08:00:00.000Z`,
      reviewOn: true,
      steps: [{ kind: "new", ref: "addition/l1" }, { kind: "new", ref: "addition/l2" }],
      done: { "lesson:addition/l1": `${DAY}T08:30:00.000Z` },
    };
    localStorage.setItem("koda_today_plan_v1__mia", JSON.stringify(plan));
    const step2 = round(3, { lessonId: "l2", ts: `${DAY}T09:00:00.000Z`, localDay: DAY });
    expect(earnPlanIfDone("mia", [], at)).toBe(0);
    expect(earnPlanIfDone("mia", [step2], at)).toBe(20);
    expect(earnPlanIfDone("mia", [step2], at)).toBe(0);
  });

  it("pays no plan bonus for yesterday's plan", () => {
    localStorage.setItem(
      "koda_today_plan_v1__mia",
      JSON.stringify({ day: "2026-12-06", createdAt: "2026-12-06T08:00:00.000Z", reviewOn: true, steps: [{ kind: "puzzle" }], done: { puzzle: "2026-12-06T09:00:00.000Z" } }),
    );
    expect(earnPlanIfDone("mia", [], at)).toBe(0);
  });

  it("pays the plan-done bonus once a day, outside the cap", () => {
    expect(earnPlanDone("mia", at)).toBe(20);
    expect(earnPlanDone("mia", at)).toBe(0);
    expect(earnPlanDone("mia", new Date("2026-12-08T09:00:00"))).toBe(20);
  });

  it("keeps a history, newest first", () => {
    earnFor(round(3), at);
    expect(CoinLedger.history("mia").map((e) => e.why).sort()).toEqual(["firstRound", "round", "welcome"]);
    expect(CoinLedger.history("mia").find((e) => e.why === "round")).toMatchObject({ coins: 10, ref: "addition/l1", stars: 3 });
  });

  it("pays a mastered course lesson like an easy one", () => {
    CoinsAPI.update({ welcomeGift: 0, firstRound: 0 });
    const first = round(3, { id: "e1", levelNumber: 1, ts: "2026-12-07T08:00:00Z" });
    const again = round(3, { id: "e2", levelNumber: 1, ts: "2026-12-07T09:00:00Z" });
    expect(alreadyMastered(again, [first, again])).toBe(true);
    // Not a course lesson (Rebus, Word Guess): every round is new work.
    expect(alreadyMastered(round(3, { id: "e3" }), [round(3, { id: "e0" })])).toBe(false);
    // Two stars before is not mastered.
    expect(alreadyMastered(again, [round(2, { id: "e1", levelNumber: 1, ts: "2026-12-07T08:00:00Z" }), again])).toBe(false);
  });

  it("pays a letter or picture traced again after three stars like a mastered lesson", () => {
    CoinsAPI.update({ welcomeGift: 0, firstRound: 0 });
    const trace = (id: string, stars: number, ts: string) =>
      round(stars, { id, skillId: "koda-trace", lessonId: "garden-friends-butterfly", ts });
    const first = trace("t1", 3, "2026-12-07T08:00:00Z");
    const again = trace("t2", 3, "2026-12-07T09:00:00Z");
    expect(alreadyMastered(again, [first, again])).toBe(true);
    expect(alreadyMastered(again, [trace("t1", 2, "2026-12-07T08:00:00Z"), again])).toBe(false);
    expect(alreadyMastered(first, [first])).toBe(false);
  });

  it("pays a colour-only picture half a lesson, and half again when done before", () => {
    CoinsAPI.update({ welcomeGift: 0, firstRound: 0 });
    const colour = round(3, { skillId: "koda-trace", activityId: "color", lessonId: "garden-friends-butterfly" } as Partial<LearningEvent>);
    const shares = { oneStarShare: 0.4, twoStarShare: 0.7 } as never;
    expect(payFor(colour, null, CoinsAPI.current(), shares)?.coins).toBe(5);
    expect(payFor(colour, null, CoinsAPI.current(), shares, true)?.coins).toBe(3);
    const traced = round(3, { skillId: "koda-trace", activityId: "drawing" } as Partial<LearningEvent>);
    expect(payFor(traced, null, CoinsAPI.current(), shares)?.coins).toBe(10);
  });

  it("pays a Word Guess word half a lesson, and nothing for practice past today's paid words", () => {
    const shares = { oneStarShare: 0.4, twoStarShare: 0.7 } as never;
    const word = (extra: Partial<LearningEvent>) =>
      round(3, { skillId: "koda-word-guess", activityId: "word-guess", lessonId: "word-guess:en:3", ...extra } as Partial<LearningEvent>);
    expect(payFor(word({}), null, CoinsAPI.current(), shares)?.coins).toBe(5);
    expect(payFor(word({ practice: true }), null, CoinsAPI.current(), shares)?.coins).toBe(5);
    expect(payFor(word({ practice: true, unpaid: true }), null, CoinsAPI.current(), shares)).toBeNull();
  });

  it("pays a Rebus round like a lesson, and a replay round no coins", () => {
    const shares = { oneStarShare: 0.4, twoStarShare: 0.7 } as never;
    const rebus = (extra: Partial<LearningEvent>) => round(3, { skillId: "koda-rebus", lessonId: "rebus:science", ...extra } as Partial<LearningEvent>);
    expect(payFor(rebus({}), null, CoinsAPI.current(), shares)?.coins).toBe(10);
    expect(payFor(rebus({ practice: true, unpaid: true }), null, CoinsAPI.current(), shares)).toBeNull();
  });

  it("pays group play per correct answer plus the finishing bonus", () => {
    CoinsAPI.update({ welcomeGift: 0, firstRound: 0 });
    const group = round(1, { group: true, correctFirstTry: 6 } as Partial<LearningEvent>);
    expect(earnFor(group, at)).toMatchObject({ base: 6, finish: 5, coins: 11 });
  });

  it("pays the streak prize once on reaching 3, 7 and 30", () => {
    expect(earnStreakPrize("mia", 3, true, DAY, at)).toBe(15);
    expect(earnStreakPrize("mia", 3, true, DAY, at)).toBe(0);
    expect(earnStreakPrize("mia", 4, true, "2026-12-08", at)).toBe(0);
    expect(earnStreakPrize("mia", 7, true, "2026-12-11", at)).toBe(40);
    expect(earnStreakPrize("mia", 30, false, "2027-01-03", at)).toBe(0); // not counted today yet
    expect(earnStreakPrize("mia", 30, true, "2027-01-03", at)).toBe(150);
  });
});
