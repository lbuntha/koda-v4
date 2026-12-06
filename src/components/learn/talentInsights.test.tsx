import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TalentInsights } from "./TalentInsights";
import type { TalentRow } from "../../lib/learning/talent";

const row = (id: string, label: string, percent: number, sure = true): TalentRow => ({ id, label, answered: sure ? 20 : 4, correctFirstTry: 0, percent, sure });

describe("Talent & Insights", () => {
  it("draws the shape from three places, a corner each, and greys a place with few answers", () => {
    const { container } = render(
      <TalentInsights rows={[row("subject:math", "Math", 92), row("books", "Reading", 86), row("trace", "Writing", 80), row("game:word", "Word Guess", 50, false)]} />,
    );
    const shape = container.querySelector(".talent-shape polygon");
    expect(shape?.getAttribute("points")?.split(" ")).toHaveLength(4);
    expect(container.querySelectorAll(".talent-shape circle.fill-violet-600")).toHaveLength(3);
    expect(container.querySelectorAll(".talent-shape circle.fill-surface")).toHaveLength(1);
    expect(screen.getByText("92%").className).toContain("text-emerald");
    expect(screen.getByText("50%").className).toContain("text-muted");
    expect(screen.getByText("Grey numbers need a few more rounds to be sure.")).toBeTruthy();
  });

  it("lists the rows alone, with a nudge, until the child has played three places", () => {
    const { container } = render(<TalentInsights rows={[row("subject:math", "Math", 92), row("books", "Reading", 40, false)]} />);
    expect(container.querySelector("svg")).toBeNull();
    expect(screen.getByText("Play three different things to see your shape.")).toBeTruthy();
  });

  it("draws nothing for a child who has not answered anything yet", () => {
    const { container } = render(<TalentInsights rows={[]} />);
    expect(container.innerHTML).toBe("");
  });

  it("keeps a 0% place a small shape rather than a line", () => {
    const { container } = render(<TalentInsights rows={[row("a", "A", 0), row("b", "B", 0), row("c", "C", 0)]} />);
    const points = container.querySelector(".talent-shape polygon")!.getAttribute("points")!.split(" ");
    expect(new Set(points).size).toBe(3);
  });
});
