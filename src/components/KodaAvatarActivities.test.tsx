import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { KodaAvatarActivities } from "./KodaAvatarActivities";

afterEach(() => vi.useRealTimers());

function start(name: string) {
  const onPose = vi.fn();
  const onMove = vi.fn();
  render(<KodaAvatarActivities onPose={onPose} onMove={onMove} />);
  press(name);
  return { onPose, onMove };
}
function press(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

it("demonstrates longer sequences, lets a learner retry and replay, and completes three rounds", () => {
  vi.useFakeTimers();
  const { onPose, onMove } = start("Copy Koda");
  for (const length of [2, 3, 4]) {
    press("Show me");
    const watch = () => {
      const sequence = [];
      for (let i = 0; i < length; i++) {
        const label = screen.getByRole("status").textContent!;
        expect(onMove).toHaveBeenLastCalledWith(label.toLowerCase());
        sequence.push(label);
        act(() => vi.advanceTimersByTime(1450));
      }
      return sequence;
    };
    const moves = watch();
    press(moves[0] === "Jump" ? "Wave" : "Jump");
    expect(onPose).toHaveBeenLastCalledWith("thinking");
    press("Watch again");
    expect(watch()).toEqual(moves);
    moves.forEach(press);
    expect(onPose).toHaveBeenLastCalledWith("celebrating");
    press(length === 4 ? "Finish" : "Next round");
  }
  expect(screen.getByText("You finished all three rounds!")).toBeTruthy();
  press("Play again");
  press("Show me");
  press("Activities");
  expect(onMove).toHaveBeenLastCalledWith(null);
  expect(vi.getTimerCount()).toBe(0);
});

it("counts objects once, allows undo and clears marks between rounds", () => {
  start("Count with me");
  const berries = screen.getAllByRole("button", { name: "Mango" });
  fireEvent.click(berries[1]);
  fireEvent.click(berries[0]);
  expect(berries[0].textContent).toContain("2");
  fireEvent.click(berries[1]);
  expect(berries[0].textContent).toContain("1");
  press("2");
  expect(screen.getByRole("status").textContent).toContain("once");
  press("3");
  press("Next round");
  expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
});

it("gives shape and pattern hints", () => {
  start("Find the shape");
  press("square");
  expect(screen.getByRole("status").textContent).toContain("no corners");
  press("Activities");
  press("Finish the pattern");
  press("Mango");
  expect(screen.getByRole("status").textContent).toContain("highlighted");
});
