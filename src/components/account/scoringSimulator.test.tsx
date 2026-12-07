import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("../../lib/deploymentRules", () => ({ saveDeploymentRule: vi.fn(async () => undefined), RULE_KEYS: {} }));

import { ScoringSimulator } from "./ScoringSimulator";
import { CoinsAPI } from "../../lib/coins";

describe("the Admin simulator", () => {
  it("pays the example day by the rules on the page", () => {
    CoinsAPI.reset();
    render(<ScoringSimulator />);
    // 10 + 7 + 5 + 6 (rounds) + 6 (12-page book) + 6 (group) = 40, then
    // first round 5 + plan 20 + 7-day prize 40 + group finish 5 = 110.
    expect(screen.getByTestId("sim-day").textContent).toContain("62 XP");
    expect(screen.getByTestId("sim-day").textContent).toContain("+110 coins");
  });

  it("answers one round at once when the stars or the lesson change", () => {
    CoinsAPI.reset();
    render(<ScoringSimulator />);
    const round = screen.getByTestId("sim-round");
    expect(round.textContent).toContain("+20 XP");
    expect(round.textContent).toContain("+10 coins");
    const groups = screen.getAllByRole("radiogroup");
    fireEvent.click(within(groups[1]).getByRole("radio", { name: /above grade/i }));
    fireEvent.click(within(groups[0]).getByRole("radio", { name: "★" }));
    expect(round.textContent).toContain("+8 XP");
    expect(round.textContent).toContain("+6 coins");
  });

  it("follows a rule change made on the page", () => {
    CoinsAPI.reset();
    render(<ScoringSimulator />);
    act(() => CoinsAPI.update({ enabled: false }));
    expect(screen.getByTestId("sim-round").textContent).toContain("+0 coins");
    CoinsAPI.reset();
  });
});
