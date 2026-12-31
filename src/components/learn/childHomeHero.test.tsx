import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ChildHomeHero } from "./ChildHomeHero";

const props = { greeting: { hello: "Good morning,", title: "Mia!", line: "What will you learn today?" }, stars: 24, mastered: 8 };

it("greets the child by name, says what the counts are, and keeps Koda in reach", () => {
  const room = vi.fn();
  render(<ChildHomeHero {...props} mascot={<button onClick={room}>Koda</button>} />);
  expect(screen.getByRole("heading", { name: /Good morning, Mia!/ })).toBeTruthy();
  expect(screen.getByText("24").parentElement!.textContent).toContain("24stars");
  expect(screen.getByText("8").parentElement!.textContent).toContain("8mastered");
  fireEvent.click(screen.getByRole("button", { name: "Koda" }));
  expect(room).toHaveBeenCalledOnce();
  expect(screen.getAllByRole("button")).toHaveLength(1);
});

it("still says hello to a child without a name", () => {
  render(<ChildHomeHero {...props} greeting={{ hello: null, title: "Hi there!", line: "Today" }} />);
  expect(screen.getByRole("heading").textContent?.trim()).toBe("Hi there!");
});
