import { LearningLog } from "../../lib/learning/learningLog";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LINE } from "../fixtures/items";
import type { TraceItem } from "../geometry/types";
import { TraceProgress } from "../progress/store";
import { TracePlayer } from "./TracePlayer";

const letter: TraceItem = { ...LINE, id: "practice-test-letter", title: "I", kind: "letter", script: "latin" };

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => vi.unstubAllGlobals());

function startPractice(width: number, height: number) {
  render(<TracePlayer item={letter} onExit={() => {}} />);
  const canvas = screen.getByLabelText<HTMLCanvasElement>("Writing slate");
  vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, width, height));
  canvas.setPointerCapture = vi.fn();
  fireEvent.click(screen.getByRole("button", { name: "Practice row" }));
  return { canvas };
}

function drawLine(canvas: HTMLCanvasElement, x: number, start: number, end: number) {
  fireEvent.pointerDown(canvas, { pointerId: 1, clientX: x, clientY: start });
  for (let i = 1; i <= 26; i++) {
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: x, clientY: start + ((end - start) * i) / 26 });
  }
  fireEvent.pointerUp(canvas, { pointerId: 1, clientX: x, clientY: end });
}

describe("writing practice row", () => {
  it("moves across three squares on one wide slate and keeps regular lesson progress", () => {
    const { canvas } = startPractice(900, 300);
    drawLine(canvas, 450, 48, 252); // The next square is still closed.
    expect(screen.getByText("0 of 3 traced")).toBeTruthy();

    [146, 450, 754].forEach((x, i) => {
      drawLine(canvas, x, 48, 252);
      expect(screen.getByText(`${i + 1} of 3 traced`)).toBeTruthy();
    });
    expect(TraceProgress.get(letter.id).step).toBe("watch");
    expect(LearningLog.all().some((e) => e.type === "lesson_completed")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Practise again" }));
    expect(screen.getByText("0 of 3 traced")).toBeTruthy();
    expect(screen.getByLabelText("Writing slate")).toBe(canvas);
  });

  it("keeps the active copy full-size on a phone and allows returning to the lesson", () => {
    const { canvas } = startPractice(320, 320);
    drawLine(canvas, 160, 272, 48);
    expect(screen.getByText("0 of 3 traced")).toBeTruthy();

    for (let i = 1; i <= 3; i++) {
      drawLine(canvas, 160, 48, 272);
      expect(screen.getByText(`${i} of 3 traced`)).toBeTruthy();
    }
    fireEvent.click(screen.getByRole("button", { name: "Practice row", pressed: true }));
    expect(screen.queryByText("3 of 3 traced")).toBeNull();
    expect(screen.getByRole("button", { name: "Practice row", pressed: false })).toBeTruthy();
  });
});
