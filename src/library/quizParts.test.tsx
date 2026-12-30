import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("./voice", () => ({ bookSpeaks: () => false, stop: vi.fn(), canSpeak: () => false, sentenceSpeaks: () => false, say: vi.fn(async () => true), voiceStatus: () => "no-voice", playBookRecording: vi.fn() }));
vi.mock("../assets/svg", () => ({ SvgAsset: ({ fallback }: { fallback?: React.ReactNode }) => <>{fallback}</>, SvgMarkup: () => null }));
vi.mock("../utils/audio", () => ({ playSound: vi.fn() }));

import { LearningLog } from "../lib/learning";
import { STARTER_PASSAGES } from "./data/starterPassages";
import { Quiz } from "./LibraryPage";
import { quizOf } from "./session";

const BOOK = STARTER_PASSAGES[0];
const quiz = quizOf(BOOK);
const understand = quiz.filter((q) => q.part === "understand").map((q) => (q as { question: { prompt: string; options: string[]; answer: number } }).question);
const words = quiz.filter((q) => q.part === "words").map((q) => (q as { question: { prompt: string; options: string[]; answer: number } }).question);
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const part = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) }) as HTMLButtonElement;
const spell = (letters: string[]) => { for (const l of letters) fireEvent.keyDown(screen.getAllByRole("button", { name: l })[0], { key: "Enter" }); };
const slots = () => [...document.querySelectorAll("section:not([hidden]) [data-slot]")].map((s) => s.getAttribute("data-slot"));

beforeEach(() => { localStorage.clear(); LearningLog.clear(); vi.useFakeTimers(); });
afterEach(() => vi.useRealTimers());
const open = () => { const onFinish = vi.fn(); render(<Quiz book={BOOK} onLeave={vi.fn()} onFinish={onFinish} />); return onFinish; };

it("lets a child begin with any part, and comes round to the ones left", () => {
  open();
  tap(/^Words/);
  for (const q of words) { tap(q.options[q.answer]); wait(1700); }
  expect(part("Words").disabled).toBe(true);
  // Spelling is next, though Understand was skipped.
  expect(part("Spell").getAttribute("aria-pressed")).toBe("true");
  tap(/^Understand/);
  expect(screen.getByText(understand[0].prompt)).toBeTruthy();
});

it("keeps a wrong answer when the child goes to another part and back", () => {
  open();
  const q = understand[0];
  const wrong = q.options[(q.answer + 1) % q.options.length];
  tap(wrong);
  wait(3000);
  tap("Try again");
  tap(/^Words/);
  tap(/^Understand/);
  tap(q.options[q.answer]);
  const answers = LearningLog.all().filter((e) => e.type === "answer_submitted") as unknown as { attempt: number; correct: boolean }[];
  expect(answers.map((a) => [a.attempt, a.correct])).toEqual([[1, false], [2, true]]);
});

it("shares one small set of hints between all the questions", () => {
  open();
  tap(/^Words/);
  tap("Hint (3 left)");
  tap("Hint (2 left)");
  tap(/^Spell/);
  tap("Hint (1 left)");
  expect((screen.getByRole("button", { name: "No more hints" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByText(/No hints left/)).toBeTruthy();
});

it("shows a box for each letter, and after a miss which were in the right place", () => {
  open();
  tap(/^Spell/);
  expect(slots()).toEqual(Array(6).fill("empty"));
  spell(["M", "A"]);
  expect(slots().slice(0, 3)).toEqual(["filled", "filled", "empty"]);
  tap("Undo");
  expect(slots().slice(0, 2)).toEqual(["filled", "empty"]);
  spell(["A", "R", "K", "T", "E"]);
  expect(slots()).toEqual(["right", "right", "right", "right", "wrong", "wrong"]);
  tap("Try again");
  wait(500);
  expect(slots()).toEqual(["right", "right", "right", "right", "wrong", "wrong"]);
  expect(screen.getByText("The green ones are right. Try the others.")).toBeTruthy();
});

it("gives one letter for each spelling hint, never the word", () => {
  open();
  tap(/^Spell/);
  tap("Hint (3 left)");
  expect(document.querySelectorAll("[data-given]")).toHaveLength(0);
  tap("Hint (2 left)");
  expect([...document.querySelectorAll("[data-given]")].map((e) => e.textContent)).toEqual(["M"]);
  spell(["M, suggested"]);
  expect(document.querySelector("[data-wheel-hint]")).toBeNull();
  tap("Hint (1 left)");
  expect(document.querySelector("[data-given]")!.textContent).toBe("A");
  expect(document.querySelector("[data-gap]")!.textContent).toBe("M");
});
