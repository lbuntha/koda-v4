import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { LearnChips, LearnTileGrid, learnTiles, pickOf } from "./LearnTiles";

const subjects = [
  { id: "math", name: "Math" },
  { id: "science", name: "Science", icon: "subject-thinking", tone: "pink" },
];
const courses = [{ id: "km", label: "Khmer" }, { id: "en", label: "English" }];
const labels = { reading: "Reading", writing: "Writing & Drawing" };

describe("the tiles Learn opens on", () => {
  it("lists subjects, then Reading, Writing & Drawing, then each language course", () => {
    expect(learnTiles(subjects, courses, labels).map((tile) => tile.id)).toEqual([
      "subject:math", "books", "trace", "subject:science", "course:km", "course:en",
    ]);
  });

  it("puts games after the courses", () => {
    const game = { id: "game:word" as const, label: "Word Guess", art: "kit-words" as const, tone: "pink" as const };
    expect(learnTiles(subjects, courses, labels, [game]).map((tile) => tile.id).at(-1)).toBe("game:word");
  });

  it("uses a subject's own picture and colour, and defaults for the rest", () => {
    const [math, books, trace, science, khmer] = learnTiles(subjects, courses, labels);
    expect([math.art, math.tone]).toEqual(["discovery-math", "indigo"]);
    expect([science.art, science.tone]).toEqual(["subject-thinking", "pink"]);
    expect(books.art).toBe("discovery-reading");
    expect(trace.art).toBe("discovery-writing");
    expect(khmer.art).toBe("discovery-language");
  });

  it("reads which tile is open from where Learn is", () => {
    expect(pickOf({ category: "lessons", subject: null, course: null })).toBe("all");
    expect(pickOf({ category: "lessons", subject: "math", course: null })).toBe("subject:math");
    expect(pickOf({ category: "lessons", subject: null, course: "km" })).toBe("course:km");
    expect(pickOf({ category: "books", subject: "math", course: null })).toBe("books");
    expect(pickOf({ category: "trace", subject: null, course: null })).toBe("trace");
  });
});

describe("chips and tiles", () => {
  const tiles = learnTiles(subjects, courses, labels);

  it("marks the open chip and picks another", () => {
    const onPick = vi.fn();
    render(<LearnChips tiles={tiles} value="subject:math" allLabel="All" label="What to learn" onPick={onPick} />);
    expect(screen.getByRole("button", { name: "Math" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(onPick).toHaveBeenCalledWith("all");
  });

  it("opens a place from its picture tile", () => {
    const onPick = vi.fn();
    render(<LearnTileGrid tiles={tiles} onPick={onPick} />);
    const tile = screen.getByRole("button", { name: "Reading" });
    expect(tile.querySelector("linearGradient")).not.toBeNull();
    expect(tile.querySelector('path[fill^="url(#"]')).not.toBeNull();
    fireEvent.click(tile);
    expect(onPick).toHaveBeenCalledWith("books");
  });

  it("on a phone shows a young child four places, an older one six, and the rest behind More", () => {
    const many = Array.from({ length: 8 }, (_, n) => ({ id: `subject:s${n}` as const, label: `Place ${n}`, art: "subject-math" as const, tone: "indigo" as const }));
    const onPhone = () => screen.getAllByRole("button", { name: /^Place/ }).filter((b) => !b.closest("li")!.classList.contains("max-sm:hidden"));
    const { rerender } = render(<LearnTileGrid tiles={many} onPick={() => {}} />);
    expect(onPhone()).toHaveLength(6);
    rerender(<LearnTileGrid tiles={many} young onPick={() => {}} />);
    expect(onPhone()).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: /More \(4\)/ }));
    expect(onPhone()).toHaveLength(8);
    expect(screen.getByRole("button", { name: /Show less/ }).getAttribute("aria-expanded")).toBe("true");
  });
});
