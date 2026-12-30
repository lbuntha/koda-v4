import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Passage } from "./data/passage";
import { LearningLog } from "../lib/learning";

vi.mock("./voice", () => ({ bookSpeaks: () => false, stop: vi.fn(), canSpeak: () => false, sentenceSpeaks: () => false, say: vi.fn(async () => true), voiceStatus: () => "no-voice", playBookRecording: vi.fn() }));
vi.mock("./clips", () => ({ prefetchBook: vi.fn(async () => ({ ready: 0, total: 0 })), prefetchClips: vi.fn(async () => ({ ready: 0, total: 0 })), recordingAudioSupported: () => true }));
vi.mock("../assets/svg", () => ({ SvgAsset: ({ fallback }: { fallback?: React.ReactNode }) => <>{fallback}</>, SvgMarkup: () => null }));
vi.mock("../utils/audio", () => ({ playSound: vi.fn() }));
vi.mock("../components/KodaVoiceAvatar", () => ({ KodaVoiceAvatar: () => null }));

import { BookReader } from "./BookReader";
import { Quiz } from "./LibraryPage";
import { layoutBook } from "./bookLayout";
import { pageMs, storyStops } from "./pace";
import { quizOf } from "./session";

/** Six pages of ten words, each its own page; questions about pages 1, 2, 4 and 6. */
const text = (n: number) => `Page ${n} says one two three four five six seven.`;
const ask = (page: number) => ({ id: `q${page}`, kind: "comprehension" as const, prompt: `What is on page ${page}?`, options: ["Nothing", `Thing ${page}`, "A boat"], answer: 1, evidence: `s${page}` });
const BOOK = {
  id: "six", rev: 1, title: "Six Pages", language: "en", band: "A", picture: "book", pictures: {},
  sentences: [1, 2, 3, 4, 5, 6].map((n) => ({ id: `s${n}`, text: text(n), words: text(n).split(" "), pageBreak: true })),
  questions: [1, 2, 4, 6].map(ask),
} as unknown as Passage;

const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
/** Stay on the page as long as reading takes, then turn. */
const read = () => { wait(6000); tap("Next page"); };
const onPage = (n: number) => expect(screen.getByText(new RegExp(`^Page ${n} of`, "i"))).toBeTruthy();
const finished = () => LearningLog.all().filter((e) => e.type === "reading_finished");

beforeEach(() => { localStorage.clear(); LearningLog.clear(); vi.useFakeTimers(); });
afterEach(() => vi.useRealTimers());
const open = () => {
  const onReady = vi.fn();
  render(<BookReader book={BOOK} onBack={vi.fn()} onReady={onReady} />);
  tap("Next page");
  return onReady;
};

describe("where a story stops", () => {
  it("asks near a third and two thirds in, on the page with the answer, never the last", () => {
    expect([...storyStops(BOOK, layoutBook(BOOK).story)].map(([page, q]) => [page, q.id])).toEqual([[2, "q2"], [4, "q4"]]);
    expect(storyStops({ ...BOOK, questions: [ask(6)] } as Passage, layoutBook(BOOK).story).size).toBe(0);
  });
  it("never doubts a page a quick reader could have read", () => {
    expect(pageMs(0)).toBe(0);
    expect(pageMs(10)).toBeLessThanOrEqual(2500);
    expect(pageMs(200)).toBe(8000);
  });
});

describe("a question between two pages", () => {
  it("goes on when answered, and is not asked again at the end", () => {
    const onReady = open();
    read();
    read();
    const stop = within(screen.getByTestId("story-stop"));
    fireEvent.click(stop.getByRole("button", { name: "Thing 2" }));
    wait(1500);
    onPage(3);
    read();
    read();
    fireEvent.click(within(screen.getByTestId("story-stop")).getByRole("button", { name: "Nothing" }));
    tap("Look at the page");
    onPage(4);
    tap("Next page");
    fireEvent.click(within(screen.getByTestId("story-stop")).getByRole("button", { name: "Nothing" }));
    fireEvent.click(within(screen.getByTestId("story-stop")).getByRole("button", { name: "Thing 4" }));
    wait(1500);
    onPage(5);
    read();
    wait(6000);
    fireEvent.click(screen.getAllByRole("button").at(-1)!);
    expect(onReady).toHaveBeenCalledTimes(1);
    const early = onReady.mock.calls[0][0];
    expect(early.map((o: { id: string }) => o.id)).toEqual(["q2"]);
    expect(finished()[0]).toMatchObject({ rushed: false, pagesRead: 6, quiz: true, stops: 2, stopsRight: 1 });
  });

  it("never holds a child who wants to go on", () => {
    open();
    read();
    read();
    tap("Keep going");
    onPage(3);
  });

  it("counts early answers in the questions, and asks only the rest", () => {
    const onFinish = vi.fn();
    const early = [{ part: "understand" as const, id: "q2", wrong: 0, hints: 0, reread: false }];
    render(<Quiz book={BOOK} early={early} onLeave={vi.fn()} onFinish={onFinish} />);
    for (const n of [1, 4, 6]) {
      expect(screen.getByText(`What is on page ${n}?`)).toBeTruthy();
      tap(`Thing ${n}`);
      wait(1700);
    }
    expect(onFinish.mock.calls[0][0]).toHaveLength(quizOf(BOOK).length);
  });
});

describe("a child who only turns pages", () => {
  it("is asked kindly after two quick pages, may read, and may go on", () => {
    open();
    tap("Next page");
    onPage(2);
    tap("Next page");
    expect(screen.getByTestId("story-slow")).toBeTruthy();
    tap("Read this page");
    onPage(2);
    expect(screen.queryByTestId("story-slow")).toBeNull();
  });

  it("hears it at most twice in one book, and the book is marked as rushed", () => {
    const onReady = open();
    let asked = 0;
    for (let i = 0; i < 30 && !onReady.mock.calls.length; i++) {
      if (screen.queryByTestId("story-slow")) asked += 1;
      if (screen.queryByRole("dialog")) tap("Keep going");
      else if (screen.queryByRole("button", { name: "Next page" })) tap("Next page");
      else fireEvent.click(screen.getAllByRole("button").at(-1)!);
    }
    expect(onReady).toHaveBeenCalled();
    expect(asked).toBe(2);
    expect(finished()[0]).toMatchObject({ rushed: true });
  });
});
