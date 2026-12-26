import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";

import { PracticeRoundCompleteModal } from "./RoundCompleteModal";

/**
 * The screen a child gets when a round ends.
 *
 * The rule behind the headline is pinned in `roundPraise.test.ts`; this is
 * about what actually reaches the screen — that the figures behind a round are all drawn, and
 * that a mount with no standing at all still produces a usable screen rather
 * than a row of zeroes claiming a broken streak.
 */

vi.mock("../../../utils/audio", () => ({ playSound: vi.fn() }));

const draw = (over: Partial<React.ComponentProps<typeof PracticeRoundCompleteModal>> = {}) =>
  render(
    <PracticeRoundCompleteModal
      levelNumber={7}
      levelTitle="Count the Row"
      stars={2}
      coinsEarned={7}
      nextLevelNumber={8}
      onNextLevel={() => {}}
      onPracticeAgain={() => {}}
      standing={{ streakDays: 4, dailySolved: 2, dailyGoal: 5 }}
      {...over}
    />,
  );

describe("what the round was worth", () => {
  it("shows the coins won, the streak and today's count against the goal", () => {
    draw();

    expect(screen.getByText("+7")).toBeTruthy();
    expect(screen.getByText("Coins earned")).toBeTruthy();
    expect(screen.getByText("4")).toBeTruthy();
    expect(screen.getByText("days in a row")).toBeTruthy();
    expect(screen.getByText("2/5")).toBeTruthy();
  });

  it("says week, not day, for a family whose flame counts weeks", () => {
    draw({
      standing: { streakDays: 2, cadence: "weekly", dailySolved: 1, dailyGoal: 5 },
    });

    expect(screen.getByText("weeks in a row")).toBeTruthy();
  });

  it("still draws a complete screen when the host answered with nothing", () => {
    draw({ standing: undefined });

    // No invented streak, — but the
    // round's own reward, the stars and the buttons are all still there.
    expect(screen.getByText("+7")).toBeTruthy();
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.getByText(/Count the Row/)).toBeTruthy();
  });

});

describe("a skill the child can now do", () => {
  const mastery = { value: 100, from: 90, stage: "mastered" as const, label: "Cardinality" };

  it("celebrates it once, by the lesson's own name", () => {
    draw({ mastery });
    expect(screen.getByRole("dialog", { name: "I can do it!" })).toBeTruthy();
    expect(screen.getByTestId("now-mastered").textContent).toBe("Count the Row");
  });

  it("says nothing new when the child could already do it", () => {
    draw({ mastery: { ...mastery, from: 100 } });
    expect(screen.queryByTestId("now-mastered")).toBeNull();
  });
});

describe("stars and coins", () => {
  it("shows the actual reward and lets a two-star learner replay or move on", () => {
    const replay = vi.fn();
    const advance = vi.fn();
    const { container } = draw({ coinsEarned: 20, onPracticeAgain: replay, onNextLevel: advance });

    expect(screen.getByRole("dialog", { name: "You made progress!" })).toBeTruthy();
    expect(screen.getByText("2 of 3 stars")).toBeTruthy();
    expect(container.querySelectorAll('[data-earned="true"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-earned="false"]')).toHaveLength(1);
    expect(screen.getByText("+20")).toBeTruthy();
    expect(screen.getByText("Coins earned")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Get 1 more star/ }));
    fireEvent.click(screen.getByRole("button", { name: "Next lesson (8)" }));
    expect(replay).toHaveBeenCalledOnce();
    expect(advance).toHaveBeenCalledOnce();
  });

  it("adapts the replay prompt for one star and hides it after all three", () => {
    const first = draw({ stars: 1, coinsEarned: 0 });
    expect(screen.getByRole("button", { name: /Get 2 more stars/ })).toBeTruthy();
    expect(screen.queryByText("Coins earned")).toBeNull();
    first.unmount();

    draw({ stars: 3 });
    expect(screen.queryByRole("button", { name: /more stars?/ })).toBeNull();
  });
});

describe("the headline names what happened", () => {
  it("calls out a perfect round", () => {
    draw({ perfect: true, stars: 3 });

    expect(screen.getByText("Every single one!")).toBeTruthy();
    expect(screen.queryByText("Great work!")).toBeNull();
    const toggle = screen.getByRole("button", { name: "Progress" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(screen.getByText("2/5").closest("[hidden]")).toBeNull();
    fireEvent.click(toggle);
    expect(screen.getByText("2/5").closest("[hidden]")).toBeTruthy();
  });

  it("calls the course position a lesson, not a level", () => {
    // The path position is a lesson, the way the skill page counts them
    // ("5 of 15 lessons complete").
    draw({ perfect: true, totalLessons: 15 });

    expect(screen.getByText("Lesson 7 of 15 · Count the Row")).toBeTruthy();
    expect(screen.getByText(/Next lesson/)).toBeTruthy();
  });

  it("still names the lesson when the course length is unknown", () => {
    draw({ perfect: true });

    expect(screen.getByText("Lesson 7 · Count the Row")).toBeTruthy();
  });

  it("returns to the lesson list when the skill path is complete", () => {
    draw({ nextLevelNumber: undefined });

    expect(screen.getByText("Back to lessons")).toBeTruthy();
    expect(screen.queryByText(/Next lesson/)).toBeNull();
  });
});

/**
 * The end of a path.
 *
 * The last lesson used to end exactly like the first — "Round complete", and a
 * button back to a list with nothing left on it. A child who has finished a
 * course is told they finished it, and is offered the practice that was sitting
 * unopened underneath.
 */
describe("the last lesson of a path", () => {
  it("says the skill is finished rather than counting a round", () => {
    draw({ pathComplete: true, nextLevelNumber: undefined, levelNumber: 15, totalLessons: 15 });

    expect(screen.getByText("Skill complete")).toBeTruthy();
    expect(screen.getByText("You finished every lesson!")).toBeTruthy();
    expect(screen.getByText("Lesson 15 of 15 · Count the Row")).toBeTruthy();
  });

  it("offers practice as practice, not as the next lesson", () => {
    const open = vi.fn();
    draw({ pathComplete: true, nextLevelNumber: 1, nextIsPractice: true, onNextLevel: open });

    expect(screen.getByText("Try a practice round")).toBeTruthy();
    expect(screen.queryByText(/Next lesson/)).toBeNull();
  });

  it("keeps a way out when both buttons stay in the round", () => {
    const exit = vi.fn();
    draw({
      pathComplete: true,
      nextLevelNumber: 1,
      nextIsPractice: true,
      onBackToLessons: exit,
    });

    screen.getByText("Back to lessons").click();
    expect(exit).toHaveBeenCalled();
  });

  it("counts practice rounds as practice", () => {
    draw({ practiceRound: true, levelNumber: 3, totalLessons: 5 });

    expect(screen.getByText("Practice 3 of 5 · Count the Row")).toBeTruthy();
  });

  it("names the practice set, not the lessons, at the end of practice", () => {
    draw({ pathComplete: true, practiceRound: true, nextLevelNumber: undefined });

    expect(screen.getByText("Every practice round done!")).toBeTruthy();
    expect(screen.getByText("Back to lessons")).toBeTruthy();
  });
});

/**
 * The way out, mid-course.
 *
 * The exit used to be drawn only at the end of a path, where practice was on
 * offer. Everywhere else the screen read "Next lesson" and "Practice again" —
 * both of which keep the child in the round — over a modal that covers the
 * sidebar. A child who had finished for the day had to play another round or
 * close the tab.
 */
describe("leaving at the end of a round", () => {
  it("offers both doors in the ordinary mid-course case", () => {
    const exit = vi.fn();
    const home = vi.fn();
    draw({ nextLevelNumber: 8, onBackToLessons: exit, onGoHome: home });

    // The two that carry on are still the loud ones.
    expect(screen.getByText("Next lesson (8)")).toBeTruthy();
    expect(screen.getByText("Practice again")).toBeTruthy();

    screen.getByText("Back to lessons").click();
    expect(exit).toHaveBeenCalled();

    screen.getByText("Home").click();
    expect(home).toHaveBeenCalled();
  });

  it("does not offer the lesson list twice when that is already the main button", () => {
    draw({ nextLevelNumber: undefined, onBackToLessons: vi.fn(), onGoHome: vi.fn() });

    expect(screen.getByText("Back to lessons")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Back to lessons" })).toHaveLength(1);
    // Home is never what the main button does, so it stays.
    expect(screen.getByText("Home")).toBeTruthy();
  });

  it("draws no home door for a host that has no home", () => {
    // The teacher preview and the activity harness both have a list and no
    // dashboard; the SDK publishes `goHome` as null and this follows it.
    draw({ nextLevelNumber: 8, onBackToLessons: vi.fn() });

    expect(screen.queryByText("Home")).toBeNull();
    expect(screen.getByText("Back to lessons")).toBeTruthy();
  });
});

/**
 * The card is the commonest screen in the app, so its height is a feature.
 */
describe("what the card does not repeat", () => {
  it("stays quiet when the advice is the button underneath it", () => {
    draw({ recommendation: { kind: "advance", kidMessage: "Nice work! Ready for the next one?" } });

    expect(screen.getByText("Next lesson (8)")).toBeTruthy();
    expect(screen.queryByText("Nice work! Ready for the next one?")).toBeNull();
  });

  it("speaks up when the advice disagrees with the obvious move", () => {
    // A concept that has not landed turns the primary into another round, and
    // this line is the reason why — which the buttons cannot say on their own.
    draw({ recommendation: { kind: "practise", kidMessage: "One more round to make it stick!" } });

    expect(screen.getAllByText("One more round to make it stick!").length).toBeGreaterThan(0);
    expect(screen.getByText("One more round")).toBeTruthy();
  });
});

describe("a skill that draws Koda and the stars itself", () => {
  it("gets the stars and the praise, and the card keeps its words and buttons", () => {
    draw({ scene: (view) => <p data-testid="scene">{`${view.stars} ${view.celebrating} ${view.banner}`}</p> });
    expect(screen.getByTestId("scene").textContent).toBe("2 false Well done!");
    expect(document.querySelector(".round-results-mascot")).toBeNull();
    expect(document.querySelectorAll(".round-results-star")).toHaveLength(0);
    expect(screen.getByText("+7")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^practice again$/i })).toBeTruthy();
  });

  it("can fall back to the standard picture, stars included", () => {
    draw({ scene: (view) => view.flat });
    expect(document.querySelector(".round-results-mascot")).toBeTruthy();
    expect(document.querySelectorAll(".round-results-star")).toHaveLength(3);
  });
});

describe("adaptive offers", () => {
  it("opens the warm-up and keeps the original next lesson available", () => {
    const open = vi.fn();
    const next = vi.fn();
    draw({ challenge: { direction: "warmup", lessonNumber: 5, open }, onNextLevel: next });
    fireEvent.click(screen.getByText("Warm up with Lesson 5"));
    expect(open).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByText("Next lesson (8)"));
    expect(next).toHaveBeenCalledOnce();
  });

  it("keeps replay available alongside the challenge", () => {
    const open = vi.fn();
    const replay = vi.fn();
    draw({ challenge: { direction: "stretch", lessonNumber: 8, open }, onPracticeAgain: replay });
    fireEvent.click(screen.getByText("Try a challenge · Lesson 8"));
    expect(open).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByText("Practice again"));
    expect(replay).toHaveBeenCalledOnce();
  });
});

describe("teaching reflections", () => {
  it("invites independent learners to try a different strategy after a perfect round", () => {
    draw({ teachingBand: "independent", perfect: true, stars: 3, standing: undefined });
    expect(screen.getByText("Can you find another way to solve it?")).toBeTruthy();
  });

  it("keeps practice results free of teaching prompts", () => {
    draw({ teachingBand: "guided", practiceRound: true, standing: undefined });
    expect(screen.queryByText("Which step helped you most?")).toBeNull();
  });
});
