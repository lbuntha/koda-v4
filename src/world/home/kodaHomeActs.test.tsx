import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, useEffect } from "react";
import type { SuggestContext } from "../../skills/kit/world3d/brain/suggest";
import type { ActStep } from "../../skills/kit/world3d/brain/acts";
import { KodaHomePage, homePlaceOf } from "./KodaHomePage";

/* A room that only records what Koda acts out; the act ends when the test says. */
const acted: ActStep[][] = [];
let finish: () => void = () => {};
const handle = {
  setRunning: vi.fn(),
  startRoutine: vi.fn(), interruptRoutine: vi.fn(),
  onQuiet: undefined as undefined | (() => void),
  act: vi.fn((steps: ActStep[]) => {
    acted.push(steps);
    return new Promise<void>((done) => (finish = done));
  }),
  setLayout: vi.fn(async () => {}), arrange: vi.fn(), standAt: vi.fn(), look: vi.fn(), pose: vi.fn(), study: vi.fn(), walkTo: vi.fn(async () => {}),
};
vi.mock("../../skills/kit/world3d/World3D", () => ({
  World3D: ({ onReady }: { onReady(h: unknown): void }) => {
    useEffect(() => onReady(handle), []); // eslint-disable-line react-hooks/exhaustive-deps
    return null;
  },
}));
const day: { ctx: Partial<SuggestContext> } = { ctx: {} };
vi.mock("../kodaSuggest", async (orig) => {
  const real = await orig<typeof import("../kodaSuggest")>();
  return {
    ...real,
    suggestContext: ({ memory }: { memory: SuggestContext["memory"] }): SuggestContext => ({
      nowMs: Date.now(), hour: 16, minutesLeft: null, timeUp: false, opensAt: null, closesAt: null,
      plan: { total: 3, done: 0, fixesLeft: 0 }, studiedSinceBreak: 0, studyHour: null, likes: [], ...day.ctx, memory,
    }),
  };
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  acted.length = 0;
  handle.startRoutine.mockClear();
  handle.interruptRoutine.mockClear();
  day.ctx = {};
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

const arrive = () => {
  render(<KodaHomePage learner="mia" onShop={vi.fn()} onPlanStep={vi.fn()} onOutside={vi.fn()} />);
  act(() => void vi.advanceTimersByTime(1600));
};

describe("Koda acts out the suggestion, then says it", () => {
  it("walks to the desk and points at study time; the words come when the act is done", async () => {
    arrive();
    expect(acted).toEqual([[{ kind: "walk", to: "focus" }, { kind: "point" }]]);
    expect(screen.queryByRole("dialog")).toBeNull();
    await act(async () => finish());
    expect(screen.getByRole("dialog").textContent).toContain("study time");
  });

  it("says it anyway if the act takes too long", async () => {
    arrive();
    await act(async () => void vi.advanceTimersByTime(6100));
    expect(screen.getByRole("dialog").textContent).toContain("study time");
  });

  it("says a rest at once: there is nothing to act", () => {
    day.ctx = { studiedSinceBreak: 20 };
    arrive();
    expect(acted).toEqual([]);
    expect(screen.getByRole("dialog").textContent).toContain("rest a little");
  });

  it("waits three minutes before the next suggestion, however often Koda stands quietly", async () => {
    arrive();
    await act(async () => finish());
    act(() => screen.getByRole("button", { name: "Not now" }).click());
    await act(async () => void vi.advanceTimersByTime(500));
    expect(acted).toHaveLength(1);
    act(() => handle.onQuiet?.());
    await act(async () => void vi.advanceTimersByTime(60_000));
    act(() => handle.onQuiet?.());
    expect(acted).toHaveLength(1);
    await act(async () => void vi.advanceTimersByTime(3 * 60_000));
    act(() => handle.onQuiet?.());
    expect(acted).toHaveLength(2);
  });

  it("knows the room's place for each offer", () => {
    expect(homePlaceOf("plan")).toBe("focus");
    expect(homePlaceOf("library")).toBe("door");
    expect(homePlaceOf("wardrobe")).toBe("wardrobe");
    expect(homePlaceOf("nope")).toBeNull();
  });
});

it("toggles running for a room trip", () => {
  arrive();
  const run = screen.getByRole("button", { name: "Run" });
  fireEvent.click(run);
  expect(handle.setRunning).toHaveBeenLastCalledWith(true);
  expect(run.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(run);
  expect(handle.setRunning).toHaveBeenLastCalledWith(false);
});

it("fills a quiet gap without another bubble, then yields to a tap", async () => {
  arrive();
  await act(async () => finish());
  await act(async () => void vi.advanceTimersByTime(10000));
  act(() => handle.onQuiet?.());
  expect(handle.startRoutine).not.toHaveBeenCalled();
  await act(async () => void vi.advanceTimersByTime(30000));
  act(() => handle.onQuiet?.());
  expect(handle.startRoutine).toHaveBeenCalledWith("desk");
  expect(screen.queryByRole("dialog")).toBeNull();
  handle.interruptRoutine.mockClear();
  fireEvent.pointerDown(document);
  expect(handle.interruptRoutine).toHaveBeenCalledOnce();
  act(() => handle.onQuiet?.());
  expect(handle.startRoutine).toHaveBeenCalledOnce();
});

it("keeps Koda free for the first meeting", () => {
  render(<KodaHomePage learner="mia" pauseSuggestions onShop={vi.fn()} />);
  act(() => void vi.advanceTimersByTime(120000));
  act(() => handle.onQuiet?.());
  expect(handle.startRoutine).not.toHaveBeenCalled();
  expect(acted).toHaveLength(0);
});
