import { describe, expect, it } from "vitest";
import { DECLINE_MS, DIARY_DAYS, EMPTY_MEMORY, MAX_PER_VISIT, decline, remember, suggest, took, type Offer, type SuggestContext, type SuggestMemory } from "./suggest";

const OFFERS: Offer[] = [
  { id: "plan", needs: ["finishSoon", "fixMistakes", "goalNear", "studyTime"] },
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
    expect(suggest(ctx({ minutesLeft: 5 }), OFFERS)).toEqual({ need: "finishSoon", offer: "plan", values: { n: "5", steps: "3" } });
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

describe("Koda remembers across days", () => {
  const funOnly = { plan: done, likes: [] as string[] };
  const days = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"];
  /** The child said "Not now" to `need:offer` on each of these days. */
  const saidNo = (memory: SuggestMemory, need: "fun" | "fixMistakes" | "interest", offer: string, on: string[]) =>
    on.reduce((m, day) => decline(m, need, T, offer, day), memory);

  it("rests an idea turned down three days running, for three days", () => {
    const memory = saidNo(EMPTY_MEMORY, "fun", "wardrobe", days.slice(0, 3));
    const fresh = { ...memory, declined: {} };
    expect(suggest(ctx({ ...funOnly, day: "2026-12-04", memory: fresh }), OFFERS)?.offer).toBe("outside");
    expect(suggest(ctx({ ...funOnly, day: "2026-12-06", memory: fresh }), OFFERS.filter((o) => o.id !== "outside"))).toBeNull();
    /* Rested long enough: Koda may try it again. */
    expect(suggest(ctx({ ...funOnly, day: "2026-12-07", memory: fresh }), OFFERS.filter((o) => o.id !== "outside"))?.offer).toBe("wardrobe");
  });

  it("does not rest an idea turned down twice, or with a yes in between", () => {
    const twice = { ...saidNo(EMPTY_MEMORY, "fun", "wardrobe", days.slice(0, 2)), declined: {} };
    expect(suggest(ctx({ ...funOnly, day: "2026-12-03", memory: twice }), OFFERS.filter((o) => o.id !== "outside"))?.offer).toBe("wardrobe");
    let mixed = saidNo(EMPTY_MEMORY, "fun", "wardrobe", ["2026-12-01", "2026-12-03"]);
    mixed = took(mixed, { need: "fun", offer: "wardrobe", values: {} }, "2026-12-02");
    mixed = { ...saidNo(mixed, "fun", "wardrobe", ["2026-12-04"]), declined: {} };
    expect(suggest(ctx({ ...funOnly, day: "2026-12-05", memory: mixed }), OFFERS.filter((o) => o.id !== "outside"))?.offer).toBe("wardrobe");
  });

  it("never rests the important ones: mistakes keep coming back", () => {
    const memory = { ...saidNo(EMPTY_MEMORY, "fixMistakes", "plan", days.slice(0, 3)), declined: {} };
    expect(suggest(ctx({ plan: { total: 4, done: 1, fixesLeft: 2 }, day: "2026-12-04", memory }), OFFERS)?.need).toBe("fixMistakes");
  });

  it("offers what the child likes doing first", () => {
    let memory: SuggestMemory = EMPTY_MEMORY;
    for (const day of days.slice(0, 3)) memory = took(memory, { need: "fun", offer: "outside", values: {} }, day);
    for (const day of days) expect(suggest(ctx({ ...funOnly, day, memory }), OFFERS)?.offer).toBe("outside");
  });

  it("takes turns between equal ideas, day by day", () => {
    const picks = new Set(days.map((day) => suggest(ctx({ ...funOnly, day }), OFFERS)?.offer));
    expect(picks).toEqual(new Set(["wardrobe", "outside"]));
  });

  it("forgets answers older than two weeks", () => {
    const memory = took(saidNo(EMPTY_MEMORY, "fun", "wardrobe", ["2026-11-01"]), { need: "fun", offer: "outside", values: {} }, "2026-12-01");
    expect(Object.values(memory.diary ?? {}).flatMap((e) => [...e.yes, ...e.no])).toEqual(["2026-12-01"]);
    expect(DIARY_DAYS).toBe(14);
  });
});

describe("Koda says why", () => {
  const open = { total: 4, done: 1, fixesLeft: 0, minutesLeft: 12 };
  it("names what the mistakes are about and when they were made", () => {
    const s = suggest(ctx({ plan: { ...open, fixesLeft: 2, fixAbout: "Math", fixWhen: "yesterday" } }), OFFERS);
    expect(s).toMatchObject({ need: "fixMistakes", values: { n: "2", about: "Math", when: "yesterday" } });
  });
  it("says how long the child has studied when it suggests a rest", () => {
    expect(suggest(ctx({ plan: done, studiedSinceBreak: 22 }), OFFERS)?.values).toEqual({ n: "22" });
  });
  it("says the steps and minutes left", () => {
    expect(suggest(ctx({ plan: open, minutesLeft: 4 }), OFFERS)?.values).toEqual({ n: "4", steps: "3" });
    expect(suggest(ctx({ plan: open }), OFFERS)).toMatchObject({ need: "studyTime", values: { steps: "3", minutes: "12" } });
  });
});

describe("Koda knows the parent's goals", () => {
  const open = { total: 4, done: 2, fixesLeft: 0 };
  it("cheers the child on when a goal is close, after mistakes and before study time", () => {
    const goal = { id: "plan", left: 1, coins: 20 };
    expect(suggest(ctx({ plan: open, goal }), OFFERS)).toMatchObject({ need: "goalNear", offer: "plan", values: { goal: "plan", n: "1", coins: "20" } });
    expect(suggest(ctx({ plan: { ...open, fixesLeft: 1 }, goal }), OFFERS)?.need).toBe("fixMistakes");
  });
  it("tells the days goal with its number of days", () => {
    expect(suggest(ctx({ plan: open, goal: { id: "days", left: 1, coins: 50, need: 5 } }), OFFERS)?.values).toEqual({ goal: "days", n: "1", coins: "50", need: "5" });
  });
  it("says nothing about goals when there is none near (or the plan is done)", () => {
    expect(suggest(ctx({ plan: open, goal: null }), OFFERS)?.need).toBe("studyTime");
    expect(suggest(ctx({ plan: done, goal: { id: "plan", left: 1, coins: 20 } }), OFFERS)?.need).not.toBe("goalNear");
  });
});


describe("companion encouragement", () => {
  const offers: Offer[] = [...OFFERS, { id: "encourage", needs: ["encouragement"] }];
  const today = ctx({ day: "2026-12-16", encouragement: { kind: "improved", band: "guided" } });
  it("remembers each kind for the day and respects the visit limit", () => {
    const idea = suggest(today, offers)!;
    expect(idea.need).toBe("encouragement");
    const memory = remember(EMPTY_MEMORY, idea);
    expect(suggest({ ...today, memory }, offers)?.need).toBe("studyTime");
    expect(suggest({ ...today, memory, day: "2026-12-17" }, offers)?.need).toBe("encouragement");
    expect(suggest({ ...today, memory: { ...memory, shown: MAX_PER_VISIT } }, offers)).toBeNull();
  });
  it("leaves time limits and breaks in charge", () => {
    expect(suggest({ ...today, timeUp: true }, offers)?.need).toBe("timesUp");
    expect(suggest({ ...today, minutesLeft: 2 }, offers)?.need).toBe("finishSoon");
    expect(suggest({ ...today, studiedSinceBreak: 20 }, offers)?.need).toBe("rest");
  });
});
