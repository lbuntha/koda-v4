import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { LessonBoard } from "./LessonBoard";

it("lists each subject with its lessons, and leads to building or hides the board", () => {
  const on = { onBuild: vi.fn(), onHide: vi.fn() };
  const subject = (id: string, label: string, count: number) => ({ tile: { id: `subject:${id}` as const, label, art: "discovery-math" as const, tone: "indigo" as const }, count });
  render(<LessonBoard total={15} subjects={[subject("math", "Math", 9), subject("science", "Science", 1)]} other={5} {...on} />);
  const words = (li: HTMLElement) => [...li.querySelectorAll("p")].map((p) => p.textContent).join(": ");
  expect(screen.getAllByRole("listitem").map(words)).toEqual(["Math: 9 lessons", "Science: 1 lesson", "More lessons: 5 lessons"]);
  fireEvent.click(screen.getByRole("button", { name: "Hide" }));
  fireEvent.click(screen.getByRole("button", { name: "Build" }));
  expect(on.onHide).toHaveBeenCalledOnce();
  expect(on.onBuild).toHaveBeenCalledOnce();
});
