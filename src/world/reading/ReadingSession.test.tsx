import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

// These turn pages at once; the pauses that would bring have their own test (library/storyPause.test.tsx).
vi.mock("../../library/pace", async (real) => ({ ...(await real<typeof import("../../library/pace")>()), pageMs: () => 0, storyStops: () => new Map() }));
vi.mock("../../library/voice", () => ({ bookSpeaks: () => false, stop: vi.fn(), canSpeak: () => false, sentenceSpeaks: () => false, say: vi.fn(async () => true), voiceStatus: () => "no-voice" }));
vi.mock("../../library/clips", () => ({ prefetchBook: vi.fn(async () => ({ ready: 0, total: 0 })), prefetchClips: vi.fn(async () => ({ ready: 0, total: 0 })), recordingAudioSupported: () => true }));
vi.mock("../../assets/svg", () => ({ SvgAsset: ({ fallback }: { fallback?: React.ReactNode }) => <>{fallback}</>, SvgMarkup: () => null }));
vi.mock("../../utils/audio", () => ({ playSound: vi.fn() }));

import { STARTER_PASSAGES } from "../../library/data/starterPassages";
import { finishBook } from "../../library/LibraryPage";
import { LibraryProgress } from "../../library/progress";
import { ReadingSession } from "./ReadingSession";

const BOOK = STARTER_PASSAGES[0];
const PLAIN = { ...BOOK, id: "plain", questions: [], spell: [], wordQuestions: [] } as unknown as typeof BOOK;
const calm = { sound: "rain", volume: 0.5, allowed: true, pick: vi.fn(), setVolume: vi.fn(), turnOn: vi.fn() } as never;
const setup = (minutes: 5 | null = 5, book = BOOK) => {
  const on = { onExit: vi.fn(), onTurn: vi.fn() };
  return { ...on, ...render(<ReadingSession book={book} minutes={minutes} calm={calm} {...on} />) };
};
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const hidden = (value: boolean) => act(() => {
  Object.defineProperty(document, "hidden", { configurable: true, value });
  document.dispatchEvent(new Event("visibilitychange"));
});

beforeEach(() => { localStorage.clear(); LibraryProgress.clear(); vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); Reflect.deleteProperty(document, "hidden"); });

it("waits for the page turn when time is up, then lets the child keep reading with no clock", () => {
  setup();
  tap("Next page");
  wait(5 * 60_000 + 1000);
  expect(screen.getByRole("button", { name: "Time's up" })).toBeTruthy();
  expect(screen.queryByText(/You read for/)).toBeNull();
  tap("Next page");
  expect(screen.getByText("You read for 5 min!")).toBeTruthy();
  fireEvent.click(screen.getAllByRole("button", { name: "Keep reading" }).at(-1)!);
  expect(screen.queryByText("You read for 5 min!")).toBeNull();
  expect(screen.queryByRole("button", { name: "Time's up" })).toBeNull();
});

it("tells Koda which way each page turned", () => {
  const { onTurn } = setup();
  tap("Next page");
  tap("Next page");
  tap("Previous page");
  tap("Next page");
  expect(onTurn.mock.calls).toEqual([[false], [false], [true], [false]]);
});

it("stops the clock while the app is hidden", () => {
  setup();
  wait(60_000);
  hidden(true);
  wait(30 * 60_000);
  hidden(false);
  wait(1000);
  expect(screen.getByRole("timer").textContent).toBe("3:59");
});

it("Finish goes back to the room, pays nothing, and the book opens at the same page next time", () => {
  const first = setup();
  wait(5 * 60_000 + 1000);
  tap("Next page");
  tap("Finish");
  expect(first.onExit).toHaveBeenCalledTimes(1);
  expect(LibraryProgress.get(BOOK.id, BOOK.rev)).toMatchObject({ stage: "read", page: 1 });
  first.unmount();
  setup();
  expect(screen.getByText(/^Page 1 of/i)).toBeTruthy();
});

it("shows no clock when the child chose no timer", () => {
  setup(null);
  wait(60 * 60_000);
  tap("Next page");
  expect(screen.queryByRole("timer")).toBeNull();
  expect(screen.queryByText(/You read for/)).toBeNull();
});

it("a finished book counts as in the Library, and forgets the page", () => {
  LibraryProgress.set(BOOK.id, { stage: "read", rev: BOOK.rev });
  LibraryProgress.keepPage(BOOK.id, BOOK.rev, 2);
  expect(finishBook(BOOK, [])).toBeGreaterThanOrEqual(1);
  const kept = LibraryProgress.get(BOOK.id, BOOK.rev);
  expect(kept?.stage).toBe("done");
  expect(kept?.page).toBeUndefined();
});

it("a book with no questions ends with a kind card, then the room", () => {
  const { onExit } = setup(null, PLAIN);
  for (let next = screen.queryByRole("button", { name: "Next page" }); next; next = screen.queryByRole("button", { name: "Next page" })) fireEvent.click(next);
  tap(/finished/i);
  expect(screen.getByText("You finished the book!")).toBeTruthy();
  expect(onExit).not.toHaveBeenCalled();
  expect(LibraryProgress.get("plain", BOOK.rev)?.stage).toBe("done");
  fireEvent.click(screen.getAllByRole("button", { name: "Back to the library" }).at(-1)!);
  expect(onExit).toHaveBeenCalledTimes(1);
});

it("closing keeps the page and says how much of the clock is used; it goes on from there", () => {
  const first = setup();
  tap("Next page");
  wait(60_000);
  tap("Close the book");
  expect(first.onExit).toHaveBeenCalledWith({ minutes: 5, read: 60_000 });
  first.unmount();
  render(<ReadingSession book={BOOK} minutes={5} before={60_000} calm={calm} onExit={vi.fn()} />);
  wait(1000);
  expect(screen.getByRole("timer").textContent).toBe("3:59");
  expect(screen.getByText(/^Page 1 of/i)).toBeTruthy();
});

it("keeps the page calm: letter size and the night page are behind one button", () => {
  setup();
  expect(screen.queryByRole("button", { name: "Larger text" })).toBeNull();
  tap("Letters and night page");
  expect(screen.getByRole("button", { name: "Larger text" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Use dark mode" })).toBeTruthy();
});
