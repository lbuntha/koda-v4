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
