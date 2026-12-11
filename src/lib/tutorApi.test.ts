import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * A written question, and the plan's daily limit on them.
 *
 * "Used up today" and "not in your plan" come back as a 429 the panel explains
 * in its own words, never as a network failure that falls back to the canned
 * local hint.
 */

vi.mock("./sync/session", () => ({
  accessToken: async () => "token",
  SessionAPI: { current: () => ({ learnerId: "l_mia" }) },
}));
vi.mock("./personas", () => ({ currentPersonaId: () => "koda" }));

afterEach(() => vi.unstubAllGlobals());

const answer = (status: number, body: unknown) =>
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  });
let sent: Record<string, unknown>[] = [];

describe("asking Koda in writing", () => {
  it("reports a used-up day as a limit, with its reason", async () => {
    sent = [];
    answer(429, { code: "koda_limit", kind: "writing", reason: "used_up" });
    const { askKodaInWriting } = await import("./tutorApi");

    expect(await askKodaInWriting({ question: "why?" })).toEqual({
      text: null,
      error: "limit",
      limit: "used_up",
      degraded: false,
    });
  });

  it("says whose day the question counts against", async () => {
    sent = [];
    answer(200, { replyText: "What do you notice?" });
    const { askKodaInWriting } = await import("./tutorApi");

    await askKodaInWriting({ question: "why?" });

    expect(sent[0].learnerId).toBe("l_mia");
    expect(typeof sent[0].tzOffsetMinutes).toBe("number");
  });
});
