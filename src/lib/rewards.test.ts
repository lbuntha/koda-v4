import { beforeEach, describe, expect, it, vi } from "vitest";

const calls: { path: string; method?: string; body?: unknown }[] = [];
let answer: (path: string, opts: { method?: string; body?: unknown }) => unknown = () => ({});
vi.mock("./sync/session", async (orig) => ({ ...(await orig<object>()), accessToken: async () => "t" }));
vi.mock("./sync/api", async (orig) => {
  const real = await orig<typeof import("./sync/api")>();
  return {
    ...real,
    request: async (path: string, opts: { method?: string; body?: unknown } = {}) => {
      if (!path.startsWith("/rewards")) return {};
      calls.push({ path, method: opts.method, body: opts.body });
      return answer(path, opts);
    },
  };
});

import { ApiError } from "./sync/api";
import { GOALS_DEFAULTS, REWARDS_DEFAULTS, Rewards, localDay, rewardName, sanitiseRewards } from "./rewards";

beforeEach(() => {
  localStorage.clear();
  calls.length = 0;
  answer = () => ({});
});

describe("the admin's rewards rule", () => {
  it("starts with Koda's four rewards and four goals, on for Free and paid", () => {
    expect(sanitiseRewards(undefined)).toEqual(REWARDS_DEFAULTS);
    expect(GOALS_DEFAULTS).toEqual({
      plan: { on: true, percent: 70, coins: 20 },
      time: { on: true, coins: 20 },
      careful: { on: true, mistakes: 5, answers: 20, coins: 30 },
      days: { on: true, days: 5, coins: 50 },
    });
  });

  it("drops bad rewards and keeps each id once", () => {
    const got = sanitiseRewards({
      free: false,
      list: [
        { id: "ok", name: { en: "Swim", km: "" } },
        { id: "ok", name: { en: "Again", km: "" } },
        { id: "Bad Id", name: { en: "X", km: "" } },
        { id: "noname", name: { en: " ", km: "" } },
      ],
    });
    expect(got.free).toBe(false);
    expect(got.paid).toBe(true);
    expect(got.list).toEqual([{ id: "ok", name: { en: "Swim", km: "" } }]);
  });

  it("keeps the goals' numbers in range and a goal switched off", () => {
    const got = sanitiseRewards({ goals: { plan: { on: true, percent: 500, coins: 5000 }, careful: { mistakes: 0, answers: 30, coins: 0 }, days: { on: false, days: 1 } } });
    expect(got.goals.plan).toEqual({ on: true, percent: 100, coins: 1000 });
    expect(got.goals.careful).toEqual({ on: true, mistakes: 5, answers: 30, coins: 0 });
    expect(got.goals.days).toEqual({ on: false, days: 2, coins: 50 });
  });

  it("names a reward in Khmer when it has one", () => {
    expect(rewardName({ en: "Ice cream", km: "ការ៉េម" }, "km")).toBe("ការ៉េម");
    expect(rewardName({ en: "Ice cream", km: "" }, "km")).toBe("Ice cream");
    expect(rewardName("Swim", "km")).toBe("Swim");
  });
});

describe("talking to the server", () => {
  it("loads the child's goals for the device's own day", async () => {
    answer = () => ({ enabled: true, day: "2026-12-09", goals: [], rewards: [], wins: [] });
    await Rewards.load("mia", "2026-12-09");
    expect(calls[0]).toMatchObject({ path: "/rewards/mia?day=2026-12-09", method: "GET" });
    expect(localDay(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });

  it("a parent gives a chosen reward, or says not now", async () => {
    expect(await Rewards.answer("mia", "w1", "story")).toBeNull();
    expect(calls[0]).toMatchObject({ path: "/rewards/wins/mia/w1", method: "POST", body: { answer: "give", rewardId: "story" } });
    expect(await Rewards.answer("mia", "w1", null)).toBeNull();
    expect(calls[1]).toMatchObject({ body: { answer: "notNow" } });
  });

  it("says why the server said no", async () => {
    answer = () => {
      throw new ApiError(409, "answered", "already");
    };
    expect(await Rewards.answer("mia", "w1", "story")).toBe("answered");
    answer = () => {
      throw new ApiError(409, "something_new", "?");
    };
    expect(await Rewards.answer("mia", "w1", "story")).toBe("failed");
  });

  it("answers offline without calling", async () => {
    const spy = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    expect(await Rewards.answer("mia", "w1", null)).toBe("offline");
    expect(await Rewards.load("mia")).toBe("offline");
    expect(calls).toEqual([]);
    spy.mockRestore();
  });
});
