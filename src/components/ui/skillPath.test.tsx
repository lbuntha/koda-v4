import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UISkillPath, type UISkillPathItem } from "./UISkillPath";

afterEach(cleanup);

const show = (items: UISkillPathItem[]) => {
  const onSelect = vi.fn();
  render(<UISkillPath items={items} onSelect={onSelect} />);
  return onSelect;
};
const row = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;

describe("what a lesson costs", () => {
  it("says Premium, and says nothing about free", () => {
    const onSelect = show([
      { id: "free", title: "First steps", state: "available", tier: "free" },
      { id: "paid-open", title: "Big challenge", state: "available", tier: "premium" },
      { id: "paid-locked", title: "Expert round", state: "premium", tier: "premium" },
    ]);
    expect(screen.queryByText("Free")).toBeNull();
    expect(screen.getAllByText("Premium")).toHaveLength(2);
    expect(row("Big challenge (Premium)").disabled).toBe(false);
    // The tap is what explains a plan lock, so it still presses.
    fireEvent.click(row("Expert round (Premium) (subscription required)"));
    expect(onSelect).toHaveBeenCalledWith("paid-locked");
    expect(row("First steps").disabled).toBe(false);
  });
});

describe("the rows", () => {
  it("say Play on the next lesson and nowhere else, with one control each", () => {
    show([
      { id: "done", title: "Count Them All", state: "completed", stars: 2 },
      { id: "next", title: "Put Them Together", state: "current" },
      { id: "open", title: "Count On", state: "available" },
    ]);
    expect(screen.getAllByText("Play")).toHaveLength(1);
    expect(screen.getAllByRole("button")).toHaveLength(3);
    expect(row("Count Them All (Done)").querySelector("[data-stars='2']")).toBeTruthy();
    expect(row("Put Them Together").textContent).toContain("2");
  });

  it("do not let a closed lesson be pressed, and say to a screen reader that it is closed", () => {
    const onSelect = show([{ id: "later", title: "Start with the Bigger Number", state: "locked" }]);
    fireEvent.click(row("Start with the Bigger Number (locked)"));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("carry a note and a mark of their own where they are given one", () => {
    show([{ id: "p", title: "Practice: Colours", state: "locked", mark: <i data-testid="again" />, note: "By yourself, without help" }]);
    expect(screen.getByTestId("again")).toBeTruthy();
    expect(row("Practice: Colours (locked) (By yourself, without help)").textContent).not.toContain("1");
  });
});
