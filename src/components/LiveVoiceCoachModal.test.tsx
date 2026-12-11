import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The voice panel on a plan with no talk time.
 *
 * It must not open a line at all (that is the expensive call), and it must not
 * be a dead end either: the child is told plainly and offered typing.
 */

const started = vi.fn();
vi.mock("../utils/geminiLiveAudio", () => ({
  GeminiLiveVoiceSession: class {
    constructor() {
      started();
    }
    start() {
      return Promise.resolve();
    }
    stop() {}
  },
}));

const talkLimit = vi.fn();
vi.mock("../lib/billing", async (importOriginal) => {
  const real = await importOriginal<typeof import("../lib/billing")>();
  return {
    ...real,
    Billing: {
      ...real.Billing,
      kodaLimit: (kind: string) => (kind === "talk" ? talkLimit() : 10),
    },
  };
});
vi.mock("../lib/kodaUsage", () => ({
  useKodaUsage: () => ({ today: null, refresh: () => {}, setTalkLeft: () => {} }),
}));
vi.mock("./KodaVoiceAvatar", () => ({ KodaVoiceAvatar: () => null }));
vi.mock("./KodaAvatarCollection", () => ({ KodaAvatarCollectionButton: () => null }));

const { LiveVoiceCoachModal } = await import("./LiveVoiceCoachModal");

beforeEach(() => {
  started.mockReset();
  talkLimit.mockReset();
});

describe("a plan with no talk time", () => {
  it("opens no voice line and offers typing instead", () => {
    talkLimit.mockReturnValue(0);
    render(<LiveVoiceCoachModal isOpen onClose={() => {}} onSwitchToText={() => {}} />);

    expect(started).not.toHaveBeenCalled();
    expect(screen.getByText("Talking with Koda comes with a paid plan.")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Type to Koda" }).length).toBeGreaterThan(0);
  });

  it("opens the line when the plan has talk time", () => {
    talkLimit.mockReturnValue(5);
    render(<LiveVoiceCoachModal isOpen onClose={() => {}} onSwitchToText={() => {}} />);

    expect(started).toHaveBeenCalled();
  });
});
