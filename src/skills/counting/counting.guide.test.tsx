import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderActivity, type ActivityHarness } from "../kit/testing";
import { skill } from ".";
import {
  isWander,
  nextCell,
  nextTarget,
  skippedTopRow,
} from "./internal/guide/countGuide";
import { GUIDE_DEFAULTS, forgetGuideQuiet, levelFor, waitMs } from "../kit";
import { PreferencesAPI } from "../../lib/preferences";
import { countingVoiceLines } from "./internal/voiceLines";

// jsdom does not implement opening a native dialog.
HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
HTMLDialogElement.prototype.close ??= function () { this.open = false; };

/**
 * The coach, across every technique counting teaches.
 *
 * Three halves, which is the shape the thing itself has. The arithmetic — which
 * object is next, how long to wait, which rung — needs no screen. The behaviour
 * is driven the way a stuck five-year-old drives it: stops moving, taps the
 * same rocket twice, fills the bottom row first. And the last part is the one
 * that matters most across fifteen lessons: that all five engines coach the
 * *same way*, because a child should only have to learn this once.
 *
 * What every one of these guards is that the coach is offline. Nothing here
 * awaits a request, and a suite that passes with the network unplugged is the
 * whole claim.
 */

const { orbit, subitize, tenframe, numberline, base10 } = skill.activities;

/** A lesson's real params, with the counts pinned so copy can be read exactly. */
const lessonParams = (id: string, question: Record<string, unknown> = {}) => {
  const lesson = skill.lessons.find((l) => l.id === id)!;
  const params = lesson.params as Record<string, unknown>;
  return {
    ...params,
    question: { ...(params.question as Record<string, unknown>), ...question },
  };
};

/** Rung one of every ladder: the lesson's own kidTip. */
const kidTipOf = (id: string) =>
  (skill.lessons.find((l) => l.id === id)!.params as { play: { kidTip: string } }).play.kidTip;

const objects = () => screen.getAllByRole("button", { name: /^rocket \d/ });
const tap = (n: number) =>
  act(() => {
    objects()[n].click();
  });
const press = (name: RegExp | string) =>
  act(() => {
    screen.getByRole("button", { name }).click();
  });

/** Nothing happens for this long. */
const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

const exampleTitle = "Learn with an example";

const coaching = (): string | null =>
  screen.queryByText(/Koda is helping/)?.closest("[role=status]")?.textContent ?? null;

/** Every cue raised, as the learning log recorded it. */
const cues = (h: ActivityHarness, kind = "walkthrough"): (number | undefined)[] =>
  h.koda
    .only("learning.supportUsed")
    .filter((call) => call.args[0] === kind)
    .map((call) => call.args[1] as number | undefined);

describe("what the coach decides", () => {
  it("points at the next thing along the route the learner is taking", () => {
    expect(nextTarget(4, [])).toBe(0);
    expect(nextTarget(4, [0, 1]), "carrying on rightwards").toBe(2);
    expect(nextTarget(4, [3, 2]), "carrying on leftwards").toBe(1);
    // Rightwards with no row left that way: they skipped one, so send them back.
    expect(nextTarget(4, [0, 3])).toBe(1);
    expect(nextTarget(4, [0, 1, 2, 3]), "nothing left to point at").toBe(-1);
  });

  it("tells hopping about a row from counting it in either direction", () => {
    expect(isWander([], 2), "the first tap can be anywhere").toBe(false);
    expect(isWander([0], 1)).toBe(false);
    expect(isWander([0], 3)).toBe(true);
    // Steadily right to left is counting in order, and must not be corrected.
    expect(isWander([3, 2], 1)).toBe(false);
  });

  it("fills a ten-frame in reading order, and knows when the top row was skipped", () => {
    const empty = Array<boolean>(10).fill(false);
    expect(nextCell(empty)).toBe(0);
    expect(nextCell([true, true, ...empty.slice(2)])).toBe(2);

    expect(skippedTopRow(empty, 2), "a top-row box is never a skip").toBe(false);
    expect(skippedTopRow(empty, 5), "the bottom row while the top is empty").toBe(true);
    const topFull = [true, true, true, true, true, ...Array<boolean>(5).fill(false)];
    expect(skippedTopRow(topFull, 5), "the bottom row once the top is full").toBe(false);
  });

  it("grows less patient as a question goes on, but never nags", () => {
    const first = waitMs({}, { started: false, shown: 0 });
    expect(first, "seven seconds to make a start").toBe(GUIDE_DEFAULTS.startMs);
    expect(
      waitMs({}, { started: true, shown: 0 }),
      "shorter once they are going — a pause then means a lost thread",
    ).toBeLessThan(first);
    expect(waitMs({}, { started: true, shown: 3 })).toBe(GUIDE_DEFAULTS.floorMs);
    expect(waitMs({ startMs: 1000 }, { started: false, shown: 0 }), "a lesson may tune it").toBe(
      GUIDE_DEFAULTS.floorMs,
    );
  });

  it("starts gently, and climbs only where gentle has already failed", () => {
    expect(levelFor({ shown: 0, coachedQuestions: 0 })).toBe(1);
    expect(levelFor({ shown: 1, coachedQuestions: 0 })).toBe(2);
    // Two coached questions in: this child is past the gentlest thing.
    expect(levelFor({ shown: 0, coachedQuestions: 2 })).toBe(2);
    expect(levelFor({ shown: 5, coachedQuestions: 0 }), "three rungs, no more").toBe(3);
  });
});

describe("the coach on screen", () => {
  beforeEach(() => {
    forgetGuideQuiet();
    vi.useFakeTimers();
    // Four rockets, every time: a cue can then be read word for word.
    vi.spyOn(Math, "random").mockReturnValue(0);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("leaves a learner who is working alone", () => {
    const h = renderActivity(orbit, {
      params: lessonParams("count-in-a-row", { countRange: [4, 4], settleMs: 0 }),
      level: 1,
    });

    tap(0);
    wait(2000);
    tap(1);
    wait(2000);

    expect(coaching(), "a pause between taps is thinking, not being stuck").toBeNull();
    expect(cues(h)).toEqual([]);
    h.unmount();
  });

  it("steps in when the counting stops, and says where to start", () => {
    const h = renderActivity(orbit, {
      params: lessonParams("count-in-a-row", { countRange: [4, 4], settleMs: 0 }),
      level: 1,
    });

    wait(GUIDE_DEFAULTS.startMs - 500);
    expect(coaching(), "not before the child has had time to think").toBeNull();

    wait(1000);
    // Rung one is the lesson's own kidTip: the strategy, in the lesson's words,
    // with no reference to the row on screen.
    expect(coaching()).toContain(kidTipOf("count-in-a-row"));
    expect(cues(h), "filed as help given, at rung one").toEqual([1]);
    h.unmount();
  });

  it("answers a second tap on a counted object at once", () => {
    const h = renderActivity(orbit, {
      params: lessonParams("count-in-a-row", { countRange: [4, 4], settleMs: 0 }),
      level: 1,
    });

    tap(0);
    tap(0);

    expect(coaching(), "no clock: the child is acting on a wrong idea now").not.toBeNull();
    expect(cues(h), "the badges are already on screen — first, say so").toEqual([1]);
    h.unmount();
  });

  it("climbs to walking them through it, and the light follows", () => {
    const h = renderActivity(orbit, {
      params: lessonParams("count-in-a-row", { countRange: [4, 4], settleMs: 0 }),
      level: 1,
    });

    tap(0);
    tap(0); // told
    tap(0); // shown
    tap(0); // walked
    expect(cues(h)).toEqual([1, 2, 3]);

    expect(objects()[1].getAttribute("aria-label")).toContain("touch this one next");
    tap(1);
    expect(
      objects()[2].getAttribute("aria-label"),
      "the light moved on with them rather than going out",
    ).toContain("touch this one next");
    h.unmount();
  });

  it("gets quicker on a learner who has already needed it", () => {
    const h = renderActivity(orbit, {
      params: lessonParams("count-in-a-row", { countRange: [4, 4], settleMs: 0 }),
      level: 1,
    });

    wait(GUIDE_DEFAULTS.startMs);
    expect(cues(h)).toEqual([1]);

    tap(0); // acted on it, so the cue goes away
    expect(coaching()).toBeNull();

    wait(GUIDE_DEFAULTS.betweenMs - GUIDE_DEFAULTS.hurryMs);
    expect(cues(h), "the second wait is shorter, and lands higher").toEqual([1, 2]);
    h.unmount();
  });

  it("goes away for good when the learner says they are fine, until they ask", () => {
    const h = renderActivity(orbit, {
      params: lessonParams("count-in-a-row", { countRange: [4, 4], settleMs: 0 }),
      level: 1,
    });

    wait(GUIDE_DEFAULTS.startMs);
    expect(coaching()).not.toBeNull();

    press(/Got it/i);
    expect(coaching()).toBeNull();

    wait(GUIDE_DEFAULTS.startMs * 4);
    expect(cues(h), "Got it means no more help on its own").toEqual([1]);
    expect(coaching()).toBeNull();

    press(exampleTitle);
    expect(screen.getByRole("dialog", { name: exampleTitle })).toBeTruthy();
    h.unmount();

    const again = renderActivity(orbit, {
      params: lessonParams("count-in-a-row", { countRange: [4, 4], settleMs: 0 }),
      level: 1,
    });
    wait(GUIDE_DEFAULTS.startMs * 4);
    expect(coaching(), "nor in the next round of this skill").toBeNull();
    again.unmount();
  });

  it("keeps the lesson's own method behind Back and Next", () => {
    const lesson = skill.lessons.find((l) => l.id === "count-in-a-row")!;
    const [firstStep] = (lesson.params as { play: { stepByStep: string[] } }).play.stepByStep;
    const h = renderActivity(orbit, {
      params: lessonParams("count-in-a-row", { countRange: [4, 4], settleMs: 0 }),
      level: 1,
    });

    wait(GUIDE_DEFAULTS.startMs);
    expect(coaching(), "page one is the one thing to do next").not.toContain(firstStep);

    press("Next");
    expect(coaching(), "and how it is done is one press away").toContain(firstStep);
    h.unmount();
  });

  it("stays out of practice, where the scaffolding is the point", () => {
    const h = renderActivity(orbit, {
      params: lessonParams("practice-orbit", { countRange: [4, 4], settleMs: 0, mode: "row" }),
      level: 16,
    });

    wait(GUIDE_DEFAULTS.startMs * 3);
    expect(coaching()).toBeNull();
    expect(cues(h)).toEqual([]);
    h.unmount();
  });

  it("opens the same example whether or not automatic coaching is enabled", () => {
    const exampleText = (features: Record<string, boolean>) => {
      const h = renderActivity(orbit, {
        params: lessonParams("count-in-a-row", { countRange: [4, 4], settleMs: 0 }),
        level: 1,
        features,
      });
      press(exampleTitle);
      const shown = screen.getByRole("dialog", { name: exampleTitle }).textContent;
      h.unmount();
      return shown;
    };

    expect(exampleText({})).toBe(exampleText({ guide_coach: false }));
  });

  it("stays out when a parent has switched it off", () => {
    const h = renderActivity(orbit, {
      params: lessonParams("count-in-a-row", { countRange: [4, 4], settleMs: 0 }),
      level: 1,
      features: { guide_coach: false },
    });

    wait(GUIDE_DEFAULTS.startMs * 3);
    expect(coaching()).toBeNull();
    h.unmount();
  });

  it("is shown even where it cannot be heard", () => {
    const h = renderActivity(orbit, {
      params: lessonParams("count-in-a-row", { countRange: [4, 4], settleMs: 0 }),
      level: 1,
      features: { audio_speech: false },
    });
    const before = h.koda.count("speech.say");

    wait(GUIDE_DEFAULTS.startMs);

    expect(coaching(), "a silent lesson is not an unguided one").toContain(
      kidTipOf("count-in-a-row"),
    );
    expect(h.koda.count("speech.say")).toBe(before);
    h.unmount();
  });
});

describe("the coach set to speak up once", () => {
  beforeEach(() => {
    forgetGuideQuiet();
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const once = (settings: Record<string, unknown> = {}) =>
    renderActivity(orbit, {
      params: lessonParams("count-in-a-row", { countRange: [4, 4], settleMs: 0 }),
      level: 1,
      settings: { coachMode: "once", coachIdleSeconds: 15, ...settings },
    });

  it("waits the admin's idle time, then shows one hint", () => {
    const h = once();

    wait(14_500);
    expect(coaching(), "not before the idle time").toBeNull();
    wait(1000);
    expect(coaching()).toContain(kidTipOf("count-in-a-row"));
    expect(cues(h)).toEqual([1]);
    h.unmount();
  });

  it("counts idle from the last tap", () => {
    const h = once();

    wait(10_000);
    tap(0);
    wait(10_000);
    expect(coaching(), "a tap restarts the idle clock").toBeNull();
    wait(5_500);
    expect(cues(h)).toEqual([1]);
    h.unmount();
  });

  it("does not climb, and does not come back once put away", () => {
    const h = once();

    wait(15_000);
    wait(60_000);
    expect(cues(h), "left showing, it stays on the first rung").toEqual([1]);

    press(/Got it/i);
    wait(60_000);
    expect(coaching()).toBeNull();
    expect(cues(h), "put away, it stays away").toEqual([1]);
    h.unmount();
  });

  it("does not jump in on an odd move", () => {
    const h = once();

    tap(0);
    tap(0);
    expect(coaching()).toBeNull();
    expect(cues(h)).toEqual([]);
    h.unmount();
  });

  it("reopens the same worked example when the child asks again", () => {
    const h = once();

    press(exampleTitle);
    const first = screen.getByRole("dialog", { name: exampleTitle }).textContent;
    press("Back to practice");
    press(exampleTitle);
    expect(screen.getByRole("dialog", { name: exampleTitle }).textContent).toBe(first);
    expect(cues(h, "hint")).toEqual([1]);
    h.unmount();
  });

  it("uses whatever idle time the admin set", () => {
    const h = once({ coachIdleSeconds: 5 });

    wait(5_100);
    expect(cues(h)).toEqual([1]);
    h.unmount();
  });
});

describe("every technique is coached the same way", () => {
  beforeEach(() => {
    forgetGuideQuiet();
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  /** One lesson per engine, which is the whole of what a child meets. */
  const engines: [string, typeof orbit, string][] = [
    ["orbit", orbit, "count-in-a-row"],
    ["subitize", subitize, "quick-dot-groups"],
    ["tenframe", tenframe, "ten-frame-5-and-more"],
    ["numberline", numberline, "skip-counting-by-2s-and-5s"],
    ["base10", base10, "make-a-ten"],
  ];

  for (const [name, activity, lessonId] of engines) {
    it(`${name}: waits, then speaks up in the same panel`, () => {
      const h = renderActivity(activity, { params: lessonParams(lessonId), level: 1 });

      wait(GUIDE_DEFAULTS.startMs - 1000);
      expect(coaching(), `${name} interrupted a learner who was still thinking`).toBeNull();

      wait(2000);
      expect(coaching(), `${name} never stepped in`).not.toBeNull();
      expect(screen.queryByRole("dialog", { name: exampleTitle })).toBeNull();
      expect(cues(h), `${name} did not file the help it gave`).toEqual([1]);
      h.unmount();
    });

    it(`${name}: opens a complete worked example`, () => {
      const h = renderActivity(activity, { params: lessonParams(lessonId), level: 1 });

      press(exampleTitle);
      const popup = within(screen.getByRole("dialog", { name: exampleTitle }));
      expect(popup.getByRole("heading", { name: "Question" })).toBeTruthy();
      expect(popup.getByRole("heading", { name: "Solution" })).toBeTruthy();
      expect(cues(h, "hint")).toEqual([1]);
      expect(cues(h, "walkthrough")).toEqual([]);

      press("Back to practice");
      expect(screen.queryByRole("dialog", { name: exampleTitle })).toBeNull();
      h.unmount();
    });
  }

  it("opens the authored example from a wrong answer and returns to the same question", () => {
    const h = renderActivity(tenframe, {
      params: lessonParams("ten-frame-5-and-more", { mode: "fill", targetRange: [6, 6] }),
      level: 1,
    });

    press(/^Check$/i);
    const flash = screen.getByText("Currently filled: 0. We need exactly 6 filled spots.").closest("[role=status]") as HTMLElement;
    fireEvent.click(within(flash).getByRole("button", { name: exampleTitle }));
    expect(flash.isConnected).toBe(false);
    expect(within(screen.getByRole("dialog", { name: exampleTitle })).getByRole("heading", { name: "Solution" })).toBeTruthy();
    expect(cues(h, "hint")).toEqual([1]);

    press("Back to practice");
    expect(screen.queryByRole("dialog", { name: exampleTitle })).toBeNull();
    expect(h.koda.only("learning.present")).toHaveLength(1);
    h.unmount();
  });

  it("opens the example from an automatic cue and reads the solution on request", () => {
    const h = renderActivity(orbit, { params: lessonParams("count-in-a-row"), level: 1 });

    wait(GUIDE_DEFAULTS.startMs);
    expect(coaching()).not.toBeNull();
    press(exampleTitle);
    const dialog = screen.getByRole("dialog", { name: exampleTitle });
    const popup = within(dialog);
    expect(popup.getByText("How many stars are in this row?")).toBeTruthy();
    expect(popup.getAllByRole("listitem")).toHaveLength(3);
    expect(popup.getByText("Point to the next star. Say two.")).toBeTruthy();
    press("Read solution aloud");
    expect(h.koda.only("speech.say").at(-1)?.args[0]).toBe(
      "Point to the first star. Say one. Point to the next star. Say two. Point to the last star. Say three. The last number is three. There are three stars.",
    );

    wait(GUIDE_DEFAULTS.startMs * 3);
    expect(coaching()).toBeNull();
    expect(popup.getByRole("heading", { name: "Solution" })).toBeTruthy();

    fireEvent(dialog, new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog", { name: exampleTitle })).toBeNull();
    expect(screen.getByRole("button", { name: exampleTitle }).getAttribute("aria-expanded")).toBe("false");
  });

  it("returns to answer choices when an example opens during a held dot display", () => {
    const h = renderActivity(subitize, { params: lessonParams("quick-dot-groups"), level: 1 });
    wait(GUIDE_DEFAULTS.startMs);
    wait(GUIDE_DEFAULTS.startMs);
    wait(GUIDE_DEFAULTS.startMs);
    expect(cues(h)).toEqual([1, 2, 3]);
    const choice = screen.getAllByRole<HTMLButtonElement>("button", { name: /^\d+$/ })[0];
    expect(choice.disabled).toBe(true);

    press(exampleTitle);
    press("Back to practice");
    expect(choice.disabled).toBe(false);
  });

  it("shows Khmer steps and requests the matching Voice Studio narration", () => {
    PreferencesAPI.update({ language: "km" });
    try {
      const h = renderActivity(orbit, { params: lessonParams("count-in-a-row"), level: 1 });
      press("រៀនជាមួយឧទាហរណ៍");
      const popup = within(screen.getByRole("dialog", { name: "រៀនជាមួយឧទាហរណ៍" }));
      expect(popup.getByText("ចង្អុលផ្កាយបន្ទាប់។ និយាយថា ពីរ។")).toBeTruthy();
      press("អានចម្លើយឮៗ");
      const speech = h.koda.only("speech.say").at(-1)?.args[0];
      expect(countingVoiceLines("km").find((line) => line.text === speech)?.base).toContain("Say one.");
      h.unmount();
    } finally {
      PreferencesAPI.update({ language: null });
    }
  });
});
