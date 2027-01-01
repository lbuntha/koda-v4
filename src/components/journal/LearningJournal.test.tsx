import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { buildJournal, type JournalEvent } from "../../lib/learning/journal";
import { localDayOf } from "../../lib/learning/learningLog";

const today = localDayOf(new Date());
const at = (n: number, fields: Partial<JournalEvent>): JournalEvent => ({
  id: `e${n}`, type: "lesson_completed", ts: new Date(Date.now() - 60_000 * (10 - n)).toISOString(), localDay: today,
  skillId: "measurement", lessonId: "read-the-ruler", ...fields,
});
const events: JournalEvent[] = [
  at(1, { type: "page_read", skillId: "koda-library", lessonId: "cat@2", page: 1, pageCount: 5, dwellMs: 60_000 }),
  at(2, { type: "page_read", skillId: "koda-library", lessonId: "cat@2", page: 2, pageCount: 5, dwellMs: 60_000 }),
  at(3, { type: "reading_finished", skillId: "koda-library", lessonId: "cat@2", pageCount: 5 }),
  at(4, { questionsAnswered: 5, correctFirstTry: 4, durationMs: 120_000 }),
];

let shownEvents = events;
vi.mock("../../lib/learningJournal", () => ({
  useLearningJournal: () => ({ journal: buildJournal(shownEvents), titles: { "cat@2": "The Little Cat" }, settled: true, offline: false }),
}));

describe("LearningJournal", () => {
  it("shows the day's book and lesson, each as one clean row", async () => {
    const { LearningJournal } = await import("./LearningJournal");
    render(<LearningJournal learnerId="l_1" />);
    // The learner's own tab: the toolbar names it, so only the line about it is drawn.
    expect(screen.queryByText("Activities")).toBeNull();
    expect(screen.getByText(/What you read and practised/)).toBeTruthy();
        const box = within(screen.getByTestId("journal-day"));
    expect(box.getByText("The Little Cat")).toBeTruthy();
    expect(box.getByText("2/4 pages · Finished")).toBeTruthy();
    expect(box.getByText("Read the Ruler")).toBeTruthy();
    expect(box.getByText("4/5 right")).toBeTruthy();
  });

  it("copies the entry as plain lines, one row each", async () => {
    const { handbookEntry, handbookText } = await import("./LearningJournal");
    const { buildJournal: build } = await import("../../lib/learning/journal");
    const t = (key: string, vars?: Record<string, unknown>) =>
      ({ "journal.line.read": "Read", "journal.line.practised": "Practised" })[key] ?? `${key}${vars ? JSON.stringify(vars) : ""}`;
    const entry = handbookEntry(build(events).days[0], { "cat@2": "The Little Cat" }, t as never, "en");
    const lines = handbookText(entry, t as never).split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toMatch(/^Read: The Little Cat — /);
    expect(lines[2]).toMatch(/^Practised: Read the Ruler — /);
  });

  it("names the child on a parent's view", async () => {
    const { LearningJournal } = await import("./LearningJournal");
    render(<LearningJournal learnerId="l_1" learnerName="Dara" />);
    expect(screen.getByText("Dara's activities")).toBeTruthy();
  });

  it("names a Khmer Path round Learn Khmer, as Koda's own activities are named", async () => {
    const { lessonNameOf } = await import("./LearningJournal");
    expect(lessonNameOf({ skillId: "koda-khmer-path", lessonId: "khmer-path:ka" })).toMatchObject({ skill: "Learn Khmer", lesson: null });
  });

  it("opens a book or a lesson when the child taps its row", async () => {
    const { LearningJournal } = await import("./LearningJournal");
    const onOpen = vi.fn();
    render(<LearningJournal learnerId="l_1" onOpen={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: /The Little Cat/ }));
    expect(onOpen).toHaveBeenLastCalledWith({ kind: "book", bookId: "cat" });
    fireEvent.click(screen.getByRole("button", { name: /Read the Ruler/ }));
    expect(onOpen).toHaveBeenLastCalledWith({ kind: "lesson", skillId: "measurement", lessonId: "read-the-ruler" });
  });

  it("leaves the week and the totals out of a parent's view: the report card says them", async () => {
    const { LearningJournal } = await import("./LearningJournal");
    const { unmount } = render(<LearningJournal learnerId="l_1" />);
    const week = screen.getAllByRole("list").length;
    unmount();
    render(<LearningJournal learnerId="l_1" learnerName="Dara" />);
    expect(screen.getAllByRole("list").length).toBeLessThan(week);
  });

  it("a parent's view has nothing to tap", async () => {
    const { LearningJournal } = await import("./LearningJournal");
    render(<LearningJournal learnerId="l_1" learnerName="Dara" />);
    expect(screen.queryByRole("button", { name: /The Little Cat/ })).toBeNull();
  });

  it("adds the week's growth for a grown-up only (SC9-03)", async () => {
    const { LearningJournal } = await import("./LearningJournal");
    const { unmount } = render(<LearningJournal learnerId="l_1" learnerName="Dara" />);
    expect(screen.getByRole("region", { name: "This week's growth" })).toBeTruthy();
    unmount();
    render(<LearningJournal learnerId="l_1" />);
    expect(screen.queryByRole("region", { name: "This week's growth" })).toBeNull();
  });

  it("draws a busy month a little at a time", async () => {
    const { LearningJournal } = await import("./LearningJournal");
    const { shiftDay } = await import("../../lib/learning/journal");
    shownEvents = Array.from({ length: 12 }, (_, d) => Array.from({ length: 7 }, (_, i) =>
      at(1, { id: `m${d}-${i}`, localDay: shiftDay(today, -d), lessonId: `lesson-${i}`, questionsAnswered: 5, correctFirstTry: 4 }))).flat();
    try {
      render(<LearningJournal learnerId="l_1" />);
      expect(screen.getAllByTestId("journal-day")).toHaveLength(5);
      const first = within(screen.getAllByTestId("journal-day")[0]);
      expect(first.getAllByText("4/5 right")).toHaveLength(4);
      fireEvent.click(first.getByRole("button", { name: "Show all 7" }));
      expect(first.getAllByText("4/5 right")).toHaveLength(7);
      fireEvent.click(screen.getByRole("button", { name: "Older days" }));
      expect(screen.getAllByTestId("journal-day")).toHaveLength(12);
      expect(screen.queryByRole("button", { name: "Older days" })).toBeNull();
    } finally {
      shownEvents = events;
    }
  });
});
