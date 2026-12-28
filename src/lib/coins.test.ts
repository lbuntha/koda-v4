import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./deploymentRules", () => ({ saveDeploymentRule: vi.fn(async () => undefined) }));

import { saveDeploymentRule } from "./deploymentRules";
import { COINS_DEFAULTS, CoinsAPI, bookCoins, roundCoins, roundShare, sanitiseCoins, simulateDay } from "./coins";

describe("the coin rule", () => {
  beforeEach(() => {
    CoinsAPI.reset();
    vi.mocked(saveDeploymentRule).mockClear();
  });

  it("ships with the agreed defaults", () => {
    expect(CoinsAPI.current()).toEqual(COINS_DEFAULTS);
    expect(COINS_DEFAULTS).toMatchObject({ perRound: 10, dailyCap: 120, belowGradeShare: 0.5, aboveGradeShare: 1.5, freezePrice: 50, freezeHold: 2 });
    expect(CoinsAPI.isEdited()).toBe(false);
  });

  it("saves a change for the whole deployment and reports it edited", () => {
    CoinsAPI.update({ perRound: 12 });
    expect(CoinsAPI.current().perRound).toBe(12);
    expect(CoinsAPI.isEdited()).toBe(true);
    expect(saveDeploymentRule).toHaveBeenCalledWith("coins", expect.objectContaining({ perRound: 12 }));
    expect(JSON.parse(localStorage.getItem("koda_coins_v1") ?? "{}").perRound).toBe(12);
  });

  it("never lets an easy round pay more than one at grade, or a stretch pay less", () => {
    const c = sanitiseCoins({ belowGradeShare: 2, aboveGradeShare: 0.2 });
    expect(c.belowGradeShare).toBe(1);
    expect(c.aboveGradeShare).toBe(1);
  });

  it("keeps the daily cap at least one full round and the book range in order", () => {
    const c = sanitiseCoins({ perRound: 30, dailyCap: 5, bookMin: 15, bookMax: 3 });
    expect(c.dailyCap).toBe(30);
    expect(c.bookMax).toBe(15);
  });

  it("falls back to the defaults for junk and keeps coins on unless switched off", () => {
    const c = sanitiseCoins({ perRound: Number.NaN, freezeHold: -4 } as Partial<typeof COINS_DEFAULTS>);
    expect(c.perRound).toBe(10);
    expect(c.freezeHold).toBe(0);
    expect(c.enabled).toBe(true);
    expect(sanitiseCoins({ enabled: false }).enabled).toBe(false);
  });
});

describe("what learning pays", () => {
  const shares = { twoStarShare: 0.7, oneStarShare: 0.4 };
  const c = { ...COINS_DEFAULTS };

  it("pays a round by stars", () => {
    expect(roundCoins(3, "at", c, shares)).toBe(10);
    expect(roundCoins(2, "at", c, shares)).toBe(7);
    expect(roundCoins(1, "at", c, shares)).toBe(4);
  });

  it("pays a picture by how much there is to draw or colour", () => {
    const pays = (activity: string, parts?: number) => Math.round(10 * roundShare("koda-trace", activity, parts));
    expect([3, 5, 7].map((parts) => pays("drawing", parts))).toEqual([8, 10, 13]);
    expect([3, 5, 7].map((parts) => pays("color", parts))).toEqual([4, 5, 7]);
    // Letters and lessons have no parts to count: a whole round.
    expect(pays("writing")).toBe(10);
  });

  it("halves a round below grade and adds half again for a stretch", () => {
    expect(roundCoins(3, "below", c, shares)).toBe(5);
    expect(roundCoins(1, "above", c, shares)).toBe(6);
  });

  it("pays a book by length within its range", () => {
    expect(bookCoins(4, c)).toBe(5);
    expect(bookCoins(24, c)).toBe(12);
    expect(bookCoins(100, c)).toBe(20);
  });

  it("stops rounds at the daily cap but pays bonuses on top", () => {
    const rounds = Array.from({ length: 14 }, () => ({ kind: "round" as const, stars: 3 as const, fit: "at" as const }));
    const day = simulateDay(rounds, { planDone: true, streakDays: 7 }, c, shares);
    expect(day.capped).toBe(120);
    expect(day.hitCap).toBe(true);
    expect(day.lines[11].paid).toBe(10);
    expect(day.lines[12].paid).toBe(0);
    expect(day.bonuses).toEqual({ firstRound: 5, planDone: 20, streak: 40, groupFinish: 0 });
    expect(day.total).toBe(185);
  });

  it("pays nothing when coins are switched off", () => {
    const day = simulateDay([{ kind: "round", stars: 3, fit: "at" }], { planDone: true, streakDays: 3 }, { ...c, enabled: false }, shares);
    expect(day.total).toBe(0);
  });
});
