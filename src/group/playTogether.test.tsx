import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../utils/audio", () => ({ playSound: vi.fn() }));
vi.mock("../lib/useSkillCatalog", () => ({
  useSkillCatalog: () => ({
    skills: [
      { id: "sudoku", name: "Sudoku", thumbnail: null, iconName: "grid", category: "logic" },
      { id: "tile-match", name: "Tile Match", thumbnail: null, iconName: "grid", category: "logic" },
    ],
  }),
}));

const { PlayTogetherPage } = await import("./PlayTogetherPage");

const handlers = () => ({ onJoin: vi.fn(), onHostRebus: vi.fn(), onHostSkill: vi.fn(), onOnePhone: vi.fn() });

describe("Play together", () => {
  it("gathers one door in, every game that can open a room, and one-phone play", () => {
    const on = handlers();
    render(<PlayTogetherPage online rebus skillIds={["tile-match", "sudoku", "missing"]} {...on} />);

    fireEvent.click(screen.getByRole("button", { name: /Join a room/ }));
    expect(on.onJoin).toHaveBeenCalled();

    const games = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(games[0]).toContain("Rebus Rush");
    // The order App gives, and a skill this device does not know is left out.
    expect(games.slice(1).map((text) => text?.split("Race")[0])).toEqual(["Tile Match", "Sudoku"]);

    fireEvent.click(screen.getByRole("button", { name: /Sudoku/ }));
    expect(on.onHostSkill).toHaveBeenCalledWith("sudoku");
    fireEvent.click(screen.getByRole("button", { name: /No internet needed/ }));
    expect(on.onOnePhone).toHaveBeenCalled();
  });

  it("keeps one-phone play but no rooms when a grown-up turned playing with others off", () => {
    render(<PlayTogetherPage online={false} rebus skillIds={["sudoku"]} {...handlers()} />);
    expect(screen.queryByRole("button", { name: /Join a room/ })).toBeNull();
    expect(screen.queryByText("Sudoku")).toBeNull();
    expect(screen.getByText(/Ask a grown-up/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /No internet needed/ })).toBeTruthy();
  });
});
