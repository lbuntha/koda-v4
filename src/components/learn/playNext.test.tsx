import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { getSkillLessons, isPracticeLesson } from "../../curriculum";
import type { PlanStep } from "../../lib/todayPlan";
import { getViewer } from "../../skills/viewer";
import { RoundNextSlot, PracticeRoundCompleteModal } from "../../skills/kit/chrome/RoundCompleteModal";
import { levelOf } from "./LevelSteps";
import { PlayNext } from "./PlayNext";

let steps: PlanStep[] = [];
let done: boolean[] = [];
vi.mock("./useTodayPlan", () => ({ useTodayPlan: () => ({ plan: steps.length ? { steps } : null, done, contentAvailable: () => true }) }));

const viewer = getViewer();
const lessons = getSkillLessons("grade1-math", viewer).filter((l) => !isPracticeLesson(l));
const [first, second, third] = lessons;
const onNext = vi.fn();
const onStep = vi.fn();
const show = (stars: number, next: typeof second | null = second, exitLabel?: string) => render(
  <RoundNextSlot.Provider value={{ exitLabel, card: ({ onNext: go, fallback }) => (
    <PlayNext played={first} next={next ?? undefined} completedLevels={{ [first.levelNumber]: stars }} viewer={viewer} onNext={go} onStep={onStep} fallback={fallback} />
  ) }}>
    <PracticeRoundCompleteModal levelNumber={1} levelTitle={first.title} stars={stars} nextLevelNumber={next ? 2 : undefined}
      onNextLevel={onNext} onPracticeAgain={vi.fn()} onBackToLessons={vi.fn()} />
  </RoundNextSlot.Provider>,
);

beforeEach(() => { steps = []; done = []; onNext.mockClear(); onStep.mockClear(); });

it("names the next level and how far the child has come", () => {
  show(3);
  const card = screen.getByTestId("play-next");
  expect(card.textContent).toContain(second.title);
  const level = levelOf(second, { [first.levelNumber]: 3 }, viewer);
  expect(card.textContent).toContain(`Level ${level.number} of ${level.total}`);
  expect(card.querySelectorAll('[data-step="now"]')).toHaveLength(1);
  fireEvent.click(card);
  expect(onNext).toHaveBeenCalledOnce();
});

it("offers today's plan first, and the next level under it", () => {
  steps = [{ kind: "new", ref: first.ref }, { kind: "review", ref: third.ref }, { kind: "read", bookId: "b", title: "The Little Cat" }] as PlanStep[];
  done = [true, false, false];
  show(3);
  const card = screen.getByTestId("play-next");
  expect(card.textContent).toContain("Today's plan · 1/3");
  expect(card.textContent).toContain(third.title);
  fireEvent.click(card);
  expect(onStep).toHaveBeenCalledWith(steps[1]);
  fireEvent.click(screen.getByRole("button", { name: `Or play ${second.title}` }));
  expect(onNext).toHaveBeenCalledOnce();
});

it("shows a plan's book without a level", () => {
  steps = [{ kind: "read", bookId: "b", title: "The Little Cat" }] as PlanStep[];
  done = [false];
  show(3, null);
  expect(screen.getByTestId("play-next").textContent).toContain("The Little Cat");
  expect(screen.queryByTestId("level-steps")).toBeNull();
});

it("keeps the plain button at the end of the path, and says where leaving goes", () => {
  show(3, null);
  expect(screen.queryByTestId("play-next")).toBeNull();
  expect(screen.getByRole("button", { name: "Back to lessons" })).toBeTruthy();
  show(2, second, "Back to Koda City");
  expect(screen.getByRole("button", { name: "Back to Koda City" })).toBeTruthy();
});
