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
import { CoinLedger } from "./coinLedger";
import { CoinsAPI } from "./coins";
import { MAX_PRICE, REWARDS_DEFAULTS, Rewards, rewardName, sanitiseRewards } from "./rewards";

beforeEach(() => {
  localStorage.clear();
  CoinsAPI.reset();
  calls.length = 0;
  answer = () => ({});
});

describe("the admin's rewards rule", () => {
  it("starts with Koda's four rewards, on for Free and paid", () => {
    expect(sanitiseRewards(undefined)).toEqual(REWARDS_DEFAULTS);
  });

  it("drops bad rewards, clamps prices and keeps each id once", () => {
    const got = sanitiseRewards({
      free: false,
      list: [
        { id: "ok", name: { en: "Swim", km: "" }, price: 9_999_999 },
        { id: "ok", name: { en: "Again", km: "" }, price: 50 },
        { id: "Bad Id", name: { en: "X", km: "" }, price: 50 },
        { id: "noname", name: { en: " ", km: "" }, price: 50 },
      ],
    });
    expect(got.free).toBe(false);
    expect(got.paid).toBe(true);
    expect(got.list).toEqual([{ id: "ok", name: { en: "Swim", km: "" }, price: MAX_PRICE }]);
  });

  it("names a reward in Khmer when it has one", () => {
    expect(rewardName({ en: "Ice cream", km: "ការ៉េម" }, "km")).toBe("ការ៉េម");
    expect(rewardName({ en: "Ice cream", km: "" }, "km")).toBe("Ice cream");
    expect(rewardName("Swim", "km")).toBe("Swim");
  });
});

describe("asking", () => {
  it("keeps the server's coin record at once, so the balance drops", async () => {
    CoinLedger.earn("mia", { coins: 600, why: "test" });
    answer = () => ({ key: "mia:shop", rev: 1, body: { earned: 0, spent: 200, history: [] }, ask: { id: "a1" } });
    expect(await Rewards.ask("mia", "cartoon")).toBeNull();
    expect(calls[0]).toMatchObject({ path: "/rewards/ask", method: "POST", body: { learnerId: "mia", rewardId: "cartoon" } });
    expect(CoinLedger.balance("mia")).toBe(400);
  });

  it("says why the server said no", async () => {
    answer = () => {
      throw new ApiError(409, "waiting", "already");
    };
    expect(await Rewards.ask("mia", "cartoon")).toBe("waiting");
    answer = () => {
      throw new ApiError(409, "something_new", "?");
    };
    expect(await Rewards.ask("mia", "cartoon")).toBe("failed");
  });

  it("answers offline without calling", async () => {
    const spy = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    expect(await Rewards.ask("mia", "cartoon")).toBe("offline");
    expect(await Rewards.load("mia")).toBe("offline");
    expect(calls).toEqual([]);
    spy.mockRestore();
  });

  it("a parent's answer goes to the ask", async () => {
    expect(await Rewards.answer("mia", "a1", "notNow")).toBeNull();
    expect(calls[0]).toMatchObject({ path: "/rewards/asks/mia/a1", method: "POST", body: { answer: "notNow" } });
  });
});
