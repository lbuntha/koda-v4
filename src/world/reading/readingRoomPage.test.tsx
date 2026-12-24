import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { Passage } from "../../library/data/passage";

const { shelf } = vi.hoisted(() => ({ shelf: { books: [] as Passage[] } }));
vi.mock("../../library/bookStore", () => ({ useShelf: () => shelf.books, BookStore: { shelf: () => shelf.books, subscribe: () => () => {}, version: () => 0, ready: () => true } }));
vi.mock("../../lib/calmSounds/player", () => ({ calmPlayer: { play: vi.fn(), stop: vi.fn(), setVolume: vi.fn() } }));

const session = vi.hoisted(() => ({ open: vi.fn() }));
vi.mock("./ReadingSession", () => ({
  ReadingSession: ({ book, minutes, before, onExit }: { book: Passage; minutes: number | null; before?: number; onExit(left?: { minutes: number | null; read: number }): void }) => {
    session.open(...(before === undefined ? [book.id, minutes] : [book.id, minutes, before]));
    return (
      <>
        <button type="button" onClick={() => onExit()}>leave the book</button>
        <button type="button" onClick={() => onExit({ minutes, read: 60_000 })}>close the book</button>
      </>
    );
  },
}));

import { loadCalmChoice } from "../../lib/calmSounds";
import { calmPlayer } from "../../lib/calmSounds/player";
import { PreferencesAPI } from "../../lib/preferences";
import { LibraryProgress } from "../../library/progress";
import { readingShelf } from "./readingBooks";
import { ReadingRoomPage } from "./ReadingRoomPage";

const book = (id: string, extra: Partial<Passage> = {}): Passage =>
  ({ id, rev: 1, language: "en", band: "A", title: `Book ${id}`, picture: "book", sentences: [], questions: [], pictures: {}, ...extra }) as Passage;
const ctx = (age: number | null = 7) => ({ age, recent: {}, skipped: () => false }) as never;

beforeEach(() => {
  localStorage.clear();
  PreferencesAPI.reset();
  vi.clearAllMocks();
  shelf.books = [book("a"), book("b"), book("k", { language: "km", title: "រឿង" })];
});

const setup = (online?: React.ComponentProps<typeof ReadingRoomPage>["online"]) => {
  const on = { onBack: vi.fn(), onAllBooks: vi.fn(), onSpot: vi.fn() };
  render(<ReadingRoomPage learner="mia" online={online} {...on} />);
  return on;
};
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

it("goes Read → book → minutes → start", async () => {
  setup();
  tap("Read");
  tap(/Book b/);
  expect(screen.getByRole("button", { name: /^10/ }).getAttribute("aria-pressed")).toBe("true");
  tap(/^5/);
  tap("Start reading");
  expect(session.open).toHaveBeenLastCalledWith("b", 5);
  tap("leave the book");
  expect(await screen.findByRole("button", { name: "Read" })).toBeTruthy();
});

it("can read with no timer, and Back steps back one card at a time", async () => {
  const { onBack } = setup();
  tap("Read");
  tap(/Book a/);
  tap("Back");
  expect(screen.getByText("Which book today?")).toBeTruthy();
  tap(/Book a/);
  tap("No timer");
  tap("Start reading");
  expect(session.open).toHaveBeenLastCalledWith("a", null);
  tap("leave the book");
  fireEvent.click(await screen.findByRole("button", { name: "Read" }));
  tap("Back");
  expect(onBack).not.toHaveBeenCalled();
  tap("Back");
  expect(onBack).toHaveBeenCalledTimes(1);
});

it("shows one language at a time, and says so kindly when there are no books", () => {
  setup();
  tap("Read");
  expect(screen.queryByText("រឿង")).toBeNull();
  tap("ខ្មែរ");
  expect(screen.getByText("រឿង")).toBeTruthy();
  expect(screen.queryByText("Book a")).toBeNull();
});

it("opens the full Library from the shelf", () => {
  const { onAllBooks } = setup();
  tap("Read");
  tap("All books");
  expect(onAllBooks).toHaveBeenCalled();
});

it("rests from the Rest card, and Back ends the rest, not the room", async () => {
  const { onBack } = setup();
  tap("Rest");
  tap(/Breathe with Koda/);
  expect(await screen.findByText("Breathe in")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Read" })).toBeNull();
  tap("Back");
  expect(screen.queryByText("Breathe in")).toBeNull();
  expect(onBack).not.toHaveBeenCalled();
});

it("offers to turn the family's sound on, only when it is off, and never by itself", () => {
  setup();
  expect(screen.queryByRole("button", { name: "Turn sound on" })).toBeNull();
  tap(/^Sound/);
  expect(PreferencesAPI.current().soundEnabled).toBe(false);
  tap("Turn sound on");
  expect(PreferencesAPI.current().soundEnabled).toBe(true);
  expect(screen.queryByRole("button", { name: "Turn sound on" })).toBeNull();
  expect(screen.getByRole("button", { name: "Sound: Rain" })).toBeTruthy();
});

it("plays and remembers the sound the child picks, and Quiet", () => {
  act(() => PreferencesAPI.update({ soundEnabled: true }));
  setup();
  tap("Sound: Rain");
  tap("Slow piano");
  expect(calmPlayer.play).toHaveBeenLastCalledWith("piano");
  expect(loadCalmChoice("mia").sound).toBe("piano");
  expect(within(screen.getByRole("group", { name: "Relax" })).getByRole("button", { name: "Slow piano" }).getAttribute("aria-pressed")).toBe("true");
  tap("Quiet");
  expect(loadCalmChoice("mia").sound).toBe("off");
  expect((screen.getByRole("slider", { name: "Loudness" }) as HTMLInputElement).disabled).toBe(true);
});

it("stops the sound when the child leaves", () => {
  const { unmount } = render(<ReadingRoomPage learner="mia" onBack={vi.fn()} />);
  unmount();
  expect(calmPlayer.stop).toHaveBeenCalled();
});

it("puts the book being read first, then new ones near the child's age, finished ones last", () => {
  const books = [book("done"), book("old", { ages: [12, 13] }), book("fit", { ages: [6, 8] }), book("mid"), book("km", { language: "km" })];
  LibraryProgress.set("done", { stage: "done", rev: 1 });
  LibraryProgress.set("mid", { stage: "read", rev: 1 });
  expect(readingShelf(books, "en", ctx()).map((b) => [b.book.id, b.state])).toEqual([["mid", "reading"], ["fit", "new"], ["old", "new"], ["done", "done"]]);
  expect(readingShelf(books, "en", ctx(null), 2)).toHaveLength(2);
});

it("tells the app while a book or a rest is on, so the daily limit waits for it", async () => {
  const onBusyChange = vi.fn();
  const { unmount } = render(<ReadingRoomPage learner="mia" onBack={vi.fn()} onBusyChange={onBusyChange} />);
  tap("Read");
  tap(/Book a/);
  expect(onBusyChange).toHaveBeenLastCalledWith(false);
  tap("Start reading");
  expect(onBusyChange).toHaveBeenLastCalledWith(true);
  unmount();
  expect(onBusyChange).toHaveBeenLastCalledWith(false);
});

it("has a shelf for each category in the child's language, and a book from it opens", async () => {
  shelf.books = [book("a", { category: "Animals" }), book("s", { category: "Science" }), book("k", { language: "km", category: "Khmer" })];
  setup();
  expect(screen.queryByRole("button", { name: /^Khmer/ })).toBeNull();
  tap("First floor");
  expect(screen.queryByRole("button", { name: /^Animals/ })).toBeNull();
  tap(/^Science/);
  expect(screen.queryByText("Book a")).toBeNull();
  tap(/Book s/);
  tap("Under the tree");
  expect(screen.getByRole("button", { name: "Under the tree" }).getAttribute("aria-pressed")).toBe("true");
  tap("Back");
  expect(screen.getByRole("button", { name: /Book s/ })).toBeTruthy();
  tap(/Book s/);
  tap("Start reading");
  expect(session.open).toHaveBeenLastCalledWith("s", 10);
});

it("gathers the categories past the last bookcase on it", () => {
  shelf.books = Array.from({ length: 24 }, (_, i) => book(String(i), { category: `Shelf ${String(i).padStart(2, "0")}` }));
  setup();
  tap("Second floor");
  expect(screen.queryByRole("button", { name: "Shelf 20" })).toBeNull();
  tap(/^More books/);
  expect(screen.getAllByRole("button", { name: /^Book / })).toHaveLength(4);
});

it("a closed book waits: Keep reading opens it with the same clock, Put it back is the library again", async () => {
  setup();
  tap("Read");
  tap(/Book b/);
  tap("Start reading");
  expect(screen.queryByRole("button", { name: "Back" })).toBeNull(); // one way to close it
  tap("close the book");
  expect(screen.queryByRole("button", { name: "Read" })).toBeNull();
  fireEvent.click(await screen.findByRole("button", { name: "Keep reading" }));
  expect(session.open).toHaveBeenLastCalledWith("b", 10, 60_000);
  tap("close the book");
  fireEvent.click(await screen.findByRole("button", { name: "Put it back" }));
  expect(await screen.findByRole("button", { name: "Read" })).toBeTruthy();
});

it("sits me beside a buddy who is here, and tells my buddies my seat only while I sit", async () => {
  const dara = { id: "d", generation: "g", revision: 1, away: false, state: "entered", place: "library", spot: "sofa", nickname: "Dara" };
  const on = setup({ enabled: true, connection: "ready", friends: [dara, { ...dara, id: "m", nickname: "Mia", spot: undefined }] } as never);
  tap("Friends in the library");
  expect(screen.getByText("On the sofa · First floor")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Sit with Mia" })).toBeNull();
  tap("Sit with Dara");
  fireEvent.click(await screen.findByRole("button", { name: /Book b/ }));
  expect(on.onSpot).not.toHaveBeenCalledWith("sofa");
  fireEvent.click(await screen.findByRole("button", { name: "Start reading" }));
  expect(on.onSpot).toHaveBeenLastCalledWith("sofa");
  tap("leave the book");
  expect(on.onSpot).toHaveBeenLastCalledWith(null);
});

it("folds the card to one button and opens it again, and shows each category as a card with its books", () => {
  shelf.books = [book("a", { category: "Animals" }), book("b", { category: "Animals" })];
  setup();
  expect(screen.getByRole("button", { name: /^Animals\s*2 books$/ })).toBeTruthy();
  tap("Hide the menu");
  expect(screen.queryByText("Pick a shelf")).toBeNull();
  expect(screen.getByRole("button", { name: "Whole library" })).toBeTruthy();
  tap("Show the menu");
  expect(screen.getByText("Pick a shelf")).toBeTruthy();
});
