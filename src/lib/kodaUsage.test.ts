import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * Reading what is left of today's Koda, on a connection that may not answer.
 *
 * The panel must open whatever the network does, so the read has a deadline
 * and an empty answer; the server still enforces every limit on its own.
 */

vi.mock("./sync/session", () => ({
  accessToken: async () => "token",
  SessionAPI: { current: () => ({ learnerId: "l_mia" }) },
}));

const mod = async () => await import("./kodaUsage");

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("what is left today", () => {
  it("passes on the server's answer for the active child", async () => {
    const seen: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      seen.push(url);
      return new Response(
        JSON.stringify({ talkSecondsLeft: 0, writingLeft: 7, talkInPlan: false, writingInPlan: true }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    const { fetchKodaToday } = await mod();

    expect(await fetchKodaToday()).toEqual({ talkSecondsLeft: 0, writingLeft: 7, talkInPlan: false, writingInPlan: true });
    expect(seen[0]).toContain("/koda/usage/today?");
    expect(seen[0]).toContain("learnerId=l_mia");
  });

  it("gives up after four seconds and says nothing it does not know", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      (_url: string, init: RequestInit) =>
        new Promise((_, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted")))),
    );
    const { fetchKodaToday } = await mod();

    const answer = fetchKodaToday();
    await vi.advanceTimersByTimeAsync(4_000);

    expect(await answer).toBeNull();
  });
});

describe("the note while a panel is open", () => {
  it("tries once more when the first read fails, so a slow server still gets its note", async () => {
    vi.useFakeTimers();
    let calls = 0;
    vi.stubGlobal("fetch", async () => {
      calls += 1;
      if (calls === 1) throw new Error("offline");
      return new Response(
        JSON.stringify({ talkSecondsLeft: 60, writingLeft: 4, talkInPlan: true, writingInPlan: true, writingUsed: 6 }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    const { renderHook, act } = await import("@testing-library/react");
    const { useKodaUsage } = await mod();

    const { result } = renderHook(() => useKodaUsage(true));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_500);
    });

    expect(calls).toBe(2);
    expect(result.current.today?.writingLeft).toBe(4);
  });
});
