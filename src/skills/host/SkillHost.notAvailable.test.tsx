import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { SkillHost } from "./SkillHost";

/**
 * A lesson a child cannot open — a draft skill, an old link, a resume card for
 * a lesson taken down — used to show "Activity not found … Check the skill
 * registry". Now it says so in the child's words and offers the way back.
 */
describe("SkillHost with no activity to run", () => {
  it("says the lesson is not open yet and goes back to the lessons", () => {
    const onExit = vi.fn();
    render(
      <SkillHost
        activityRef="no-such-skill/nothing"
        snapshot={{} as never}
        onAwardXp={() => {}}
        onComplete={() => {}}
        onExit={onExit}
      />,
    );
    expect(screen.getByText("This lesson isn't open yet.")).toBeTruthy();
    expect(screen.queryByText(/Check the skill registry/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back to lessons" }));
    expect(onExit).toHaveBeenCalledOnce();
  });
});
