import { afterEach, describe, expect, it, vi } from "vitest";

import { createKodaUsage, wrapUpDelaySeconds } from "./kodaUsage";

/**
 * The tutor server's side of the daily Koda limits.
 *
 * Two failure rules are the point: writing fails open (a cheap question should
 * not die with the counter), talking fails closed (an open voice line is the
 * expensive call, and nobody should get unlimited minutes because the API
 * blinked).
 */

const API = "http://api.test";
const SERVICE = "svc-token";
const AUTH = "Bearer child";

function stubFetch(answer: () => Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return answer();
  });
  return calls;
}

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

afterEach(() => vi.unstubAllGlobals());

describe("claiming a written question", () => {
  it("passes on the server's refusal", async () => {
    stubFetch(() => json({ allowed: false, left: 0, reason: "used_up" }));
    const usage = createKodaUsage(API, SERVICE);

    expect(await usage.claimWriting(AUTH, { tzOffsetMinutes: 420 })).toEqual({ allowed: false, reason: "used_up" });
  });

  it("lets the question through when the counter cannot be reached", async () => {
    stubFetch(() => Promise.reject(new Error("down")));
    const usage = createKodaUsage(API, SERVICE);

    expect(await usage.claimWriting(AUTH, { tzOffsetMinutes: 0 })).toEqual({ allowed: true, reason: null });
  });

  it("sends the service token and the caller's own token", async () => {
    const calls = stubFetch(() => json({ allowed: true, left: 3, reason: null }));
    const usage = createKodaUsage(API, SERVICE);

    await usage.claimWriting(AUTH, { learnerId: "l_1", tzOffsetMinutes: 0 });

    expect(calls[0].url).toBe(`${API}/v1/koda/usage/writing`);
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers["X-Service-Token"]).toBe(SERVICE);
    expect(headers.Authorization).toBe(AUTH);
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ learnerId: "l_1", tzOffsetMinutes: 0 });
  });
});

describe("starting a call", () => {
  it("refuses talking when the counter cannot be reached", async () => {
    stubFetch(() => json({}, 502));
    const usage = createKodaUsage(API, SERVICE);

    const start = await usage.startTalk(AUTH, { tzOffsetMinutes: 0 });
    expect(start.allowed).toBe(false);
    expect(start.reason).toBe("unavailable");
  });

  it("passes on the seconds left and the day the call belongs to", async () => {
    stubFetch(() => json({ allowed: true, secondsLeft: 60, reason: null, sessionDay: "2026-12-11" }));
    const usage = createKodaUsage(API, SERVICE);

    expect(await usage.startTalk(AUTH, { tzOffsetMinutes: 0 })).toEqual({
      allowed: true,
      secondsLeft: 60,
      reason: null,
      sessionDay: "2026-12-11",
    });
  });
});

describe("ticking a call", () => {
  it("keeps the last known seconds when a tick fails", async () => {
    stubFetch(() => Promise.reject(new Error("down")));
    const usage = createKodaUsage(API, SERVICE);

    const left = await usage.tickTalk(
      AUTH,
      { sessionDay: "2026-12-11", seconds: 15, tokensIn: 0, tokensOut: 0 },
      42,
    );
    expect(left).toBe(42);
  });
});

describe("when Koda is told to wrap up", () => {
  it("is fifteen seconds before the end", () => {
    expect(wrapUpDelaySeconds(60)).toBe(45);
  });

  it("is straight away when less than fifteen seconds are left", () => {
    expect(wrapUpDelaySeconds(10)).toBe(0);
  });
});
