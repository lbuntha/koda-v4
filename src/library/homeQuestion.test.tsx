import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
vi.mock("../assets/svg", () => ({ SvgAsset: () => null, SvgMarkup: () => null }));
import type { JournalDay } from "../lib/learning/journal";
import type { Passage } from "./data/passage";
import { AskAtHome } from "./AskAtHome";
import { askAtHome, lastStory } from "./homeQuestion";

const book = (id: string, prompts: string[], language = "en") => ({ id, title: id, language, questions: prompts.map((prompt, i) => ({ id: `${i}`, kind: "comprehension", prompt, options: ["no", `yes ${i}`], answer: 1, evidence: "s" })) }) as unknown as Passage;
const day = (d: string, ...books: [string, boolean][]) => ({ day: d, books: books.map(([bookId, finished]) => ({ bookId, finished })) }) as unknown as JournalDay;
const now = new Date(2026, 11, 30, 18);

it("asks why or how before what, and never how many", () => {
  expect(askAtHome(book("a", ["How many ducks?", "Why did it sink?", "Who came?"]))).toEqual({ question: "Why did it sink?", answer: "yes 1" });
  expect(askAtHome(book("a", ["How many ducks?", "What did Dot take?"]))?.question).toBe("What did Dot take?");
  expect(askAtHome(book("a", ["តើនរណាមក?", "ហេតុអ្វីបានជាលិច?", "នៅទីណា?"], "km"))?.question).toBe("ហេតុអ្វីបានជាលិច?");
  expect(askAtHome(book("a", []))).toBeNull();
});

it("takes the story finished last, while the child still remembers it", () => {
  const shelf = [book("old", ["Why?"]), book("new", ["Why?"]), book("letters", [])];
  expect(lastStory([day("2026-12-30", ["old", true], ["new", true], ["letters", true])], shelf, now)?.id).toBe("new");
  expect(lastStory([day("2026-12-30", ["new", false]), day("2026-12-28", ["old", true])], shelf, now)?.id).toBe("old");
  expect(lastStory([day("2026-12-27", ["old", true])], shelf, now)).toBeNull();
});

it("folds the answer away until the parent opens it", () => {
  render(<AskAtHome book={book("Boats", ["Why did it sink?"])} learnerName="Dara" />);
  expect(screen.getByRole("heading", { name: "Ask Dara about the story" })).toBeTruthy();
  expect(document.querySelector("details")!.open).toBe(false);
});
