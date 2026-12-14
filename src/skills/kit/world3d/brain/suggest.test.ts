import { describe, expect, it } from "vitest";
import { DECLINE_MS, EMPTY_MEMORY, MAX_PER_VISIT, decline, remember, suggest, type Offer, type SuggestContext } from "./suggest";

const OFFERS: Offer[] = [
  { id: "plan", needs: ["finishSoon", "fixMistakes", "studyTime"] },
  { id: "play", needs: ["rest", "timesUp"] },
  { id: "bed", needs: ["bedtime", "timesUp"] },
  { id: "shelf", needs: ["interest"], topics: ["animals"] },
  { id: "wardrobe", needs: ["fun"] },
  { id: "outside", needs: ["fun"] },
];

const T = 1_000_000;
const base: SuggestContext = {
  nowMs: T,
  hour: 16,
  minutesLeft: null,
  timeUp: false,
  opensAt: null,
  closesAt: null,
  plan: { total: 4, done: 1, fixesLeft: 0 },
  studiedSinceBreak: 0,
  studyHour: null,
  likes: [],
  memory: EMPTY_MEMORY,
};
const ctx = (patch: Partial<SuggestContext>): SuggestContext => ({ ...base, ...patch });
const done = { total: 4, done: 4, fixesLeft: 0 };

describe("Koda's suggestion brain", () => {
  it("says time is up before anything else, and offers only a rest or bed", () => {
    const s = suggest(ctx({ timeUp: true, opensAt: 16, plan: { total: 4, done: 1, fixesLeft: 2 } }), OFFERS);
    expect(s).toEqual({ need: "timesUp", offer: "play", values: { hour: "16" } });
    expect(suggest(ctx({ timeUp: true }), OFFERS.filter((o) => o.id === "plan"))).toBeNull();
  });

  it("asks to finish the plan when only a few minutes are left", () => {
    expect(suggest(ctx({ minutesLeft: 5 }), OFFERS)).toEqual({ need: "finishSoon", offer: "plan", values: { n: "5" } });
    expect(suggest(ctx({ minutesLeft: 6 }), OFFERS)?.need).not.toBe("finishSoon");
  });

  it("brings up mistakes waiting to be fixed", () => {
    expect(suggest(ctx({ plan: { total: 4, done: 1, fixesLeft: 2 } }), OFFERS)).toEqual({ need: "fixMistakes", offer: "plan", values: { n: "2" } });
  });

  it("suggests a rest after 15 minutes of study in a row", () => {
    expect(suggest(ctx({ studiedSinceBreak: 15 }), OFFERS)).toMatchObject({ need: "rest", offer: "play" });
    expect(suggest(ctx({ studiedSinceBreak: 14 }), OFFERS)?.need).not.toBe("rest");
  });

  it("suggests studying from the study hour on (or any time without one)", () => {
    expect(suggest(ctx({ studyHour: 17, hour: 16 }), OFFERS)?.need).not.toBe("studyTime");
    expect(suggest(ctx({ studyHour: 17, hour: 17 }), OFFERS)).toMatchObject({ need: "studyTime", offer: "plan" });
    expect(suggest(ctx({ studyHour: null }), OFFERS)).toMatchObject({ need: "studyTime", offer: "plan" });
  });

  it("suggests bed in the evening, within an hour of closing", () => {
    expect(suggest(ctx({ plan: done, hour: 19, closesAt: 20 }), OFFERS)).toMatchObject({ need: "bedtime", offer: "bed" });
    expect(suggest(ctx({ plan: done, hour: 17, closesAt: 18 }), OFFERS)?.need).not.toBe("bedtime");
  });

  it("follows the child's interests once the plan is done", () => {
    expect(suggest(ctx({ plan: done, likes: ["animals"] }), OFFERS)).toEqual({ need: "interest", offer: "shelf", values: { topic: "animals" } });
    expect(suggest(ctx({ plan: done, likes: [] }), OFFERS)?.need).toBe("fun");
  });

  it("still has something for a brand-new child with no plan or settings", () => {
    expect(suggest(ctx({ plan: null }), OFFERS)?.need).toBe("fun");
  });

  it("keeps quiet about a declined need for ten minutes", () => {
    const memory = decline(EMPTY_MEMORY, "studyTime", T);
    expect(suggest(ctx({ memory, nowMs: T + DECLINE_MS - 1 }), OFFERS)?.need).not.toBe("studyTime");
    expect(suggest(ctx({ memory, nowMs: T + DECLINE_MS }), OFFERS)?.need).toBe("studyTime");
  });

  it("never says the same thing twice running, and stops after a few", () => {
    const first = suggest(ctx({ plan: done }), OFFERS)!;
    expect(first).toMatchObject({ need: "fun", offer: "wardrobe" });
    expect(suggest(ctx({ plan: done, memory: remember(EMPTY_MEMORY, first) }), OFFERS)?.offer).toBe("outside");
    const tired = { ...EMPTY_MEMORY, shown: MAX_PER_VISIT };
    expect(suggest(ctx({ memory: tired }), OFFERS)).toBeNull();
    expect(suggest(ctx({ memory: tired, timeUp: true }), OFFERS)?.need).toBe("timesUp");
  });
});
