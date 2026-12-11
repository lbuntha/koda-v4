import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { KodaLeftChip, KodaLimitCard } from "./KodaLimitCard";

/**
 * What a child is told when today's Koda runs out, or was never in the plan.
 *
 * Plain words, one way forward, and never a price: only a grown-up who can
 * change the plan is offered the plans at all.
 */

describe("the limit card", () => {
  it("offers typing when talk time is used up and writing is left", () => {
    const type = vi.fn();
    render(<KodaLimitCard moment="talk_used_up" onTypeInstead={type} />);

    expect(screen.getByText("That's all the talking for today.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Type to Koda" }));
    expect(type).toHaveBeenCalled();
  });

  it("never shows the plans, or a price, to a child", () => {
    const { container } = render(<KodaLimitCard moment="talk_not_in_plan" onTypeInstead={() => {}} />);

    expect(screen.queryByRole("button", { name: "See plans" })).toBeNull();
    expect(container.textContent).not.toContain("$");
  });

  it("offers the plans to a grown-up who can change them", () => {
    const plans = vi.fn();
    render(<KodaLimitCard moment="koda_not_in_plan" onSeePlans={plans} onClose={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: "See plans" }));
    expect(plans).toHaveBeenCalled();
  });

  it("counts the questions a child asked today", () => {
    render(<KodaLimitCard moment="writing_used_up" asked={10} onClose={() => {}} />);

    expect(screen.getByText("You've asked Koda 10 questions today.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Okay" })).toBeTruthy();
  });
});

describe("what is left today", () => {
  it("says the minutes, rounded up", () => {
    render(<KodaLeftChip talkSecondsLeft={61} />);
    expect(screen.getByText("2 min of talking left today")).toBeTruthy();
  });

  it("says when less than a minute is left", () => {
    render(<KodaLeftChip talkSecondsLeft={40} />);
    expect(screen.getByText("Less than a minute of talking left")).toBeTruthy();
  });

  it("says nothing when there is no limit", () => {
    const { container } = render(<KodaLeftChip talkSecondsLeft={null} writingLeft={null} />);
    expect(container.textContent).toBe("");
  });

  it("counts questions left", () => {
    render(<KodaLeftChip writingLeft={3} />);
    expect(screen.getByText("3 questions left today")).toBeTruthy();
  });
});
