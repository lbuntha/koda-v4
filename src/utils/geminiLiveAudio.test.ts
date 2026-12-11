import { describe, expect, it, vi } from "vitest";

import { GeminiLiveVoiceSession, type LiveVoiceCallbacks } from "./geminiLiveAudio";

/**
 * What the voice line tells the app about the day's talk time.
 *
 * "Used up" is not an error: the panel answers it with its own plain card, so
 * it must never also arrive as the red error text a broken connection gets.
 */

function session(overrides: Partial<LiveVoiceCallbacks> = {}) {
  const callbacks: LiveVoiceCallbacks = { onStatusChange: vi.fn(), onError: vi.fn(), ...overrides };
  const live = new GeminiLiveVoiceSession({}, callbacks);
  const receive = (msg: unknown) =>
    (live as unknown as { handleServerMessage(msg: unknown): void }).handleServerMessage(msg);
  return { callbacks, receive };
}

describe("the day's talk time", () => {
  it("reports a used-up day to the panel, not as an error", () => {
    const onLimitReached = vi.fn();
    const { callbacks, receive } = session({ onLimitReached });

    receive({ type: "limit_reached", kind: "talk", reason: "used_up" });

    expect(onLimitReached).toHaveBeenCalledWith("used_up");
    expect(callbacks.onError).not.toHaveBeenCalled();
  });

  it("passes on how many seconds are left", () => {
    const onTalkLeft = vi.fn();
    const { receive } = session({ onTalkLeft });

    receive({ type: "talk_left", seconds: 40 });
    receive({ type: "talk_left", seconds: null });

    expect(onTalkLeft.mock.calls).toEqual([[40], [null]]);
  });
});
