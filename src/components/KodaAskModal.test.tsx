import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The written Ask Koda panel once today's questions are used up.
 *
 * One card, one way forward: nothing else on the panel that looks tappable,
 * the real count of questions asked, and talking offered where the plan has it.
 */

let today: Record<string, unknown> | null = null;
vi.mock("../lib/kodaUsage", () => ({
  useKodaUsage: () => ({ today, refresh: () => {}, setTalkLeft: () => {} }),
}));
vi.mock("../lib/useKoda", () => ({
  useKoda: () => ({
    access: () => ({ allowed: true, offered: true }),
    allows: () => true,
    ask: () => true,
    mode: "chat",
  }),
}));
vi.mock("./KodaVoiceAvatar", () => ({ KodaVoiceAvatar: () => null }));
vi.mock("./KodaAvatarCollection", () => ({ KodaAvatarCollectionButton: () => null }));

const { KodaAskModal } = await import("./KodaAskModal");

const used = (extra: Record<string, unknown> = {}) => ({
  talkSecondsLeft: 300,
  writingLeft: 0,
  talkInPlan: true,
  writingInPlan: true,
  writingUsed: 7,
  ...extra,
});

beforeEach(() => {
  today = null;
  // jsdom draws nothing, so it has no scrolling.
  Element.prototype.scrollIntoView = () => {};
});

describe("when today's questions are used up", () => {
  it("hides the starter questions, so only the card can be tapped", () => {
    today = used();
    render(<KodaAskModal isOpen onClose={() => {}} onStartVoice={() => {}} />);

    expect(screen.queryByText("I'm stuck — can you give me a hint?")).toBeNull();
  });

  it("counts the questions the child really asked", () => {
    today = used({ writingUsed: 7 });
    render(<KodaAskModal isOpen onClose={() => {}} onStartVoice={() => {}} />);

    expect(screen.getByText("You've asked Koda 7 questions today.")).toBeTruthy();
  });

  it("offers talking when the plan has talk time but no writing", () => {
    today = used({ writingInPlan: false, writingUsed: 0 });
    const talk = vi.fn();
    render(<KodaAskModal isOpen onClose={() => {}} onStartVoice={talk} />);

    expect(screen.getByText("Writing to Koda isn't part of your plan.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Talk to Koda" }));
    expect(talk).toHaveBeenCalled();
  });

  it("keeps the starter questions while some are left", () => {
    today = used({ writingLeft: 3 });
    render(<KodaAskModal isOpen onClose={() => {}} onStartVoice={() => {}} />);

    expect(screen.getByText("I'm stuck — can you give me a hint?")).toBeTruthy();
    expect(screen.getByText("3 questions left today")).toBeTruthy();
  });
});
