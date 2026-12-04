import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LearningLog } from "../../lib/learning";
import { scoreRound } from "../../skills/kit/round/scoreRound";
import { KHMER_COURSE } from "../course";
import { glyph, PATH_LETTERS, type PathLetter } from "../letters";
import { Missed } from "../missed";
import { PathCourseProvider, pathCourseOf } from "../pathCourse";
import { KHMER_PATH_SKILL_ID } from "../learning";
import { PracticeScores } from "./mastery";
import { practiceFor } from "./questions";
import { ADVANCE_MS, PracticeRound } from "./PracticeRound";

vi.mock("../../soundNames/store", () => ({
  sayUnit: vi.fn(async () => true),
  useSoundNames: () => ({ voices: {}, names: {} }),
  SoundNames: { clipFor: () => undefined, spoken: (course: string, unit: string) => (course === "km" ? `name:${unit}` : unit) },
}));
vi.mock("../../library/voice", () => ({ say: vi.fn(async () => true), canSpeak: () => true, canSpeakAny: () => true, sayAny: vi.fn(async () => true) }));

const silent = { canHear: () => false, showsWord: () => false };
const khmer = PATH_LETTERS.slice(0, 3);
const questionsOf = (targets: PathLetter[], all: PathLetter[]) => practiceFor({ targets, content: null, all, met: new Set(), settings: silent, canHearText: () => false });

function play(opts: { course?: { id: string; language: string; help: string[] }; ui?: string; logs?: boolean; targets?: PathLetter[]; all?: PathLetter[] } = {}) {
  const course = opts.course ?? KHMER_COURSE;
  const targets = opts.targets ?? khmer;
  const onMastered = vi.fn();
  render(
    <PathCourseProvider value={pathCourseOf(course, opts.ui ?? "km", opts.logs ?? true)}>
      <PracticeRound stopId="ka" title="ក" questions={questionsOf(targets, opts.all ?? [...PATH_LETTERS])} log={{ kind: "find", stopId: "ka" }} onBack={() => {}} onMastered={onMastered} />
    </PathCourseProvider>,
  );
  return { onMastered };
}

const meter = () => Number(screen.getByRole("progressbar").getAttribute("aria-valuenow"));
/** Answer the "find the same" question on screen. */
function answer(right: boolean) {
  const shown = screen.getByTestId("practice-shown").textContent;
  const choices = within(screen.getByRole("group")).getAllByRole("button");
  const pick = choices.find((b) => (b.getAttribute("aria-label") === shown) === right)!;
  fireEvent.click(pick);
}
async function next() {
  const gotIt = screen.queryByRole("button", { name: /got it|យល់ហើយ/i });
  if (gotIt) fireEvent.click(gotIt);
  else await act(async () => void vi.advanceTimersByTime(ADVANCE_MS + 10));
}

describe("the practice screen", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    PracticeScores.reset();
    LearningLog.clear();
    localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("lets an English-speaking beginner reveal a sentence's meaning", () => {
    const questions = practiceFor({
      targets: [], all: [], met: new Set(), settings: silent, canHearText: () => true,
      content: {
        sounds: [], words: [], build: [],
        sentences: [{
          text: "កុកឈរ។", help: { en: { meaning: "The egret is standing." } },
          question: "តើសត្វអ្វីឈរ?", choices: ["កង្កែប", "កុក"], answer: "កុក",
        }],
      },
    });
    render(
      <PathCourseProvider value={pathCourseOf(KHMER_COURSE, "en", false)}>
        <PracticeRound stopId="ka" title="ក" questions={questions} log={{ kind: "find", stopId: "ka" }} onBack={() => {}} onMastered={() => {}} />
      </PathCourseProvider>,
    );
    const toggle = screen.getByText("Show meaning");
    const details = toggle.closest("details")!;
    expect(details.open).toBe(false);
    fireEvent.click(toggle);
    expect(details.open).toBe(true);
    expect(within(details).getByText("The egret is standing.").lang).toBe("en");
    fireEvent.click(screen.getByRole("button", { name: "កុក" }));
    expect(meter()).toBe(15);
  });

  it("fills the meter 15 a right answer and takes 8 for a wrong one", async () => {
    play();
    expect(meter()).toBe(0);
    answer(true);
    expect(meter()).toBe(15);
    await next();
    answer(false);
    expect(meter()).toBe(7);
  });

  it("shows the why card after a mistake, with the learner's help line", () => {
    const ck: PathLetter = { id: "ck", letter: "ck", series: 0, kind: "team", group: 1, name: "ck", hint: "ck និយាយ ក ដូច c និង k", checked: true };
    const others = ["s", "a", "t"].map((l): PathLetter => ({ id: l, letter: l, series: 0, kind: "team", group: 1, name: l, hint: "", checked: true }));
    play({ course: { id: "en", language: "en", help: ["km"] }, ui: "km", targets: [ck], all: [ck, ...others] });
    answer(false);
    const card = screen.getByRole("dialog");
    expect(within(card).getByText("ck និយាយ ក ដូច c និង k")).toBeTruthy();
  });

  it("a Khmer reader of the Khmer course sees the piece's sound name, not English", () => {
    play({ ui: "km" });
    const shown = screen.getByTestId("practice-shown").textContent!;
    answer(false);
    const card = screen.getByRole("dialog");
    const letter = khmer.find((l) => glyph(l.letter) === shown)!;
    expect(within(card).getByText(`name:${letter.letter}`)).toBeTruthy();
    expect(within(card).queryByText(letter.hint)).toBeNull();
  });

  it("says Challenge zone from 80 and finishes at 100", async () => {
    PracticeScores.set("km", "ka", 75);
    const { onMastered } = play({ ui: "en" });
    expect(screen.queryByText(/challenge zone/i)).toBeNull();
    answer(true);
    expect(meter()).toBe(90);
    expect(screen.getByText(/challenge zone/i)).toBeTruthy();
    await next();
    answer(true);
    expect(meter()).toBe(100);
    await next();
    expect(onMastered).toHaveBeenCalledTimes(1);
  });

  it("gives the skills' stars and XP: scoreRound over first-try answers, not the meter's points", async () => {
    const { onMastered } = play({ ui: "en" });
    for (const right of [true, true, false, true, true, false, true, true, true, true, true]) {
      answer(right);
      await next();
    }
    const want = scoreRound({ correctFirstTry: 9, total: 11 });
    expect(onMastered).toHaveBeenCalledWith({ stars: want.stars, xp: want.xp, mistakes: 2 });
    const done = LearningLog.all({ skillId: KHMER_PATH_SKILL_ID }).find((e) => e.type === "lesson_completed");
    expect(done).toBeTruthy();
  });

  it("comes back to the meter where the child left it", () => {
    PracticeScores.set("km", "ka", 40);
    play();
    expect(meter()).toBe(40);
    cleanup();
    PracticeScores.set("km", "ka", 100);
    play();
    expect(meter()).toBe(0);
  });

  it("in the Studio preview saves nothing and logs nothing", async () => {
    play({ logs: false });
    answer(true);
    await next();
    answer(false);
    expect(PracticeScores.get("km", "ka")).toBe(0);
    expect(LearningLog.all({ skillId: KHMER_PATH_SKILL_ID })).toEqual([]);
    expect(Missed.recent("km", 5)).toEqual([]);
  });
});

describe("the Mastered screen's prize", () => {
  it("uncovers the whole picture once every stop of the unit is done, even when the grid has a spare square", async () => {
    const { Mastered } = await import("./Mastered");
    const { container } = render(<Mastered title="Done" result={null} prize={{ picture: null, pieces: 5, open: 5 }} next={null} onNext={() => {}} onBack={() => {}} />);
    expect(container.querySelectorAll("[data-covered=true]")).toHaveLength(0);
    cleanup();
    const half = render(<Mastered title="Done" result={null} prize={{ picture: null, pieces: 5, open: 2 }} next={null} onNext={() => {}} onBack={() => {}} />);
    expect(half.container.querySelectorAll("[data-covered=true]")).toHaveLength(4);
  });
});
