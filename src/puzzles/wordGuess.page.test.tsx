import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { puzzleDay } from "./day";
import { dailySnapshot, practicePuzzle, resetDailyForTests, todaysPuzzle } from "./store";

vi.mock("../utils/audio", () => ({ isVoiceEnabled: () => false, playSound: vi.fn() }));
vi.mock("./store", async (orig) => ({ ...(await orig<typeof import("./store")>()), refreshDaily: vi.fn(async () => undefined) }));

import { WordGuessPage } from "./WordGuessPage";
import { installCoinEarner } from "../lib/coinEarner";
import { CoinLedger } from "../lib/coinLedger";
import { CoinsAPI } from "../lib/coins";
import { activeLearnerId, setActiveLearner } from "../lib/learning/learningLog";
import { PAID_PRACTICE_GAMES, paidPracticeLeft, readPlay, solvedIds } from "./playStore";

beforeEach(() => {
  localStorage.clear();
  resetDailyForTests();
});

/** Today's English word on the line the page opens on. */
function todaysWord(level: number) {
  return todaysPuzzle(dailySnapshot(), { kind: "word-guess", lang: "en", level }, puzzleDay())!;
}

/** Open the page in English, whatever this browser prefers, and return today's word. */
function open() {
  render(<WordGuessPage onExit={() => undefined} />);
  fireEvent.click(screen.getByRole("button", { name: /Change the word/ }));
  fireEvent.click(screen.getByRole("tab", { name: "English" }));
  const level = Number(within(screen.getByRole("tablist", { name: "Word length" })).getByRole("tab", { selected: true }).textContent?.match(/\d/)?.[0]);
  fireEvent.click(screen.getByRole("button", { name: "Let's play!" }));
  return todaysWord(level).data.word;
}
const press = (...keys: string[]) => keys.forEach((key) => act(() => void fireEvent.keyDown(window, { key })));

describe("Word Guess", () => {
  it("opens on the word, not on instructions, and says what to do at each step", () => {
    const word = open();
    expect(screen.queryByText("How to play", { selector: "h2,h3" })).toBeNull();
    press("Enter");
    expect(screen.getByText(/Fill all \d boxes first/)).toBeTruthy();
    press(...word);
    expect(screen.getByText("Now tap Check!")).toBeTruthy();
    press("Enter");
    expect(screen.getByText("Wow, first try!")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Check/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Next word" })).toBeTruthy();
  });

  it("explains the colours after a first guess, and keeps the letters already found in view", () => {
    const word = open();
    const wrong = [..."abcdefghijklmnopqrstuvwxyz"].find((c) => !word.includes(c))!;
    press(word[0], ...Array.from({ length: word.length - 1 }, () => wrong), "Enter");
    expect(screen.getByText("Keep the green letters. Find the rest!")).toBeTruthy();
    expect(screen.getByText("not in the word")).toBeTruthy();
    const rows = screen.getByLabelText("Your guesses").children;
    expect(rows).toHaveLength(2);
    expect(rows[1].textContent).toBe(word[0].toUpperCase());
  });
});

describe("Word Guess coins", () => {
  beforeEach(() => {
    setActiveLearner({ id: "mia" });
    CoinsAPI.reset();
    CoinsAPI.update({ welcomeGift: 0, firstRound: 0, planDone: 0 });
    installCoinEarner();
  });
  const coins = () => CoinLedger.balance(activeLearnerId());
  const play = (word: string) => press(...word, "Enter");
  /** The practice word on screen: with `Math.random` at 0 it is the first the picker may choose. */
  const practiceWord = () => {
    const level = Number(screen.getByRole("button", { name: /Change the word/ }).textContent?.match(/\d/)?.[0]);
    const slot = { kind: "word-guess" as const, lang: "en" as const, level };
    const avoid = new Set([todaysWord(level).id, ...readPlay().recent]);
    return practicePuzzle(dailySnapshot(), slot, avoid, () => 0, { solved: solvedIds() })!.data.word;
  };
  const lose = (word: string) => {
    const wrong = [..."abcdefghijklmnopqrstuvwxyz"].find((c) => !word.includes(c))!;
    for (let i = 0; i < 6; i++) play(wrong.repeat(word.length));
  };

  it("pays by tries: 5 coins in three or fewer, 4 in four or five, 2 on the last", () => {
    for (const [misses, paid] of [[0, 5], [3, 4], [5, 2]]) {
      localStorage.clear();
      setActiveLearner({ id: "mia" });
      const before = coins();
      const word = open();
      const wrong = [..."abcdefghijklmnopqrstuvwxyz"].find((c) => !word.includes(c))!;
      for (let i = 0; i < misses; i++) play(wrong.repeat(word.length));
      play(word);
      expect(coins() - before).toBe(paid);
      // The game is over: more keys earn nothing.
      play(word);
      expect(coins() - before).toBe(paid);
      cleanup();
    }
  });

  it("pays today's word once, even when the page is opened again", () => {
    play(open());
    expect(coins()).toBe(5);
    cleanup();
    play(open());
    expect(coins()).toBe(5);
  });

  it("pays nothing for a lost word, and does not use up a paid practice turn", () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0);
    lose(open());
    expect(coins()).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Next word" }));
    lose(practiceWord());
    expect(readPlay().recent).toHaveLength(1);
    expect(coins()).toBe(0);
    expect(paidPracticeLeft(puzzleDay())).toBe(PAID_PRACTICE_GAMES);
    random.mockRestore();
  });

  it("pays ten practice words a day, then says the rest are for fun", () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0);
    play(open());
    for (let i = 1; i <= PAID_PRACTICE_GAMES + 1; i++) {
      fireEvent.click(screen.queryByRole("button", { name: "Next word" }) ?? screen.getByRole("button", { name: new RegExp("Play another round") }));
      play(practiceWord());
      expect(coins()).toBe(5 + 5 * Math.min(i, PAID_PRACTICE_GAMES));
    }
    expect(screen.getByText(/earned today's coins/)).toBeTruthy();
    random.mockRestore();
  });
});

describe("Word Guess keyboard", () => {
  it("leaves the keys to a window that is open, and Enter to the button it is on", () => {
    const word = open();
    fireEvent.click(screen.getByRole("button", { name: "How to play" }));
    press(...word);
    fireEvent.click(screen.getByRole("button", { name: "Let's play!" }));
    expect(screen.queryByText("Now tap Check!")).toBeNull();
    const hint = screen.getByRole("button", { name: "Hint" });
    expect(fireEvent.keyDown(hint, { key: "Enter" })).toBe(true);
    expect(screen.queryByText(/boxes first/)).toBeNull();
  });
});
