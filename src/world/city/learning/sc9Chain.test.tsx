import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LessonCompletedEvent } from "../../../lib/learning/events";
import { addDays, readReview, recordForReview } from "../../../lib/learning/review";
import { localDayOf } from "../../../lib/learning/learningLog";
import { PreferencesAPI } from "../../../lib/preferences";
import { WeekGrowth } from "../../../components/journal/WeekGrowth";
import { CityRecap } from "./CityRecap";
import { growthFor } from "./growth";

/**
 * SC9-04 · The whole growth chain, as one child and one parent meet it: a
 * review passed on its due day becomes one "remembered" line, the child's door
 * card shows it, and the parent's week counts the same line. Both languages.
 */

const kid = "sc9-chain";
const today = localDayOf(new Date());
const done = (day: string, accuracy: number): LessonCompletedEvent => ({
  id: `e-${day}-${accuracy}`, ts: new Date().toISOString(), sessionId: "s", learnerId: kid, seq: 1, tzOffsetMinutes: 420,
  skillId: "counting", activityId: "counting/touch", lessonId: "count-all", conceptKey: "count-all",
  localDay: day, type: "lesson_completed", questionsAnswered: 5, correctFirstTry: Math.round(accuracy * 5),
  firstTryAccuracy: accuracy, medianResponseMs: 3000, supportsUsed: 0, durationMs: 60_000,
});
const title = "Count Them All";
const label = () => ({ title, subtitle: "" }) as never;

afterEach(() => { cleanup(); localStorage.clear(); PreferencesAPI.update({ language: "en" }); });

function passDueReview() {
  recordForReview(done(addDays(today, -1), 1));
  recordForReview(done(today, 1));
}

function both() {
  const review = readReview(kid);
  render(<CityRecap growth={growthFor({ learner: kid, events: [], review, days: 1 })} steps={[]} lessonLabel={label}
    next={null} onNext={vi.fn()} onDone={vi.fn()} />);
  render(<WeekGrowth learnerId={kid} daysPractised={2} lessonName={() => title} />);
}

describe("SC9 growth chain", () => {
  it.each([
    ["en", "Got easier", "Remembered", "This week's growth", "1review remembered"],
    ["km", "ងាយជាងមុន", "ចាំបាន", "ការរីកចម្រើនសប្ដាហ៍នេះ", "1មេរៀនចាំបាន"],
  ])("a passed due review reaches the child's card and the parent's week (%s)", (language, easier, tag, week, count) => {
    PreferencesAPI.update({ language: language as "en" | "km" });
    passDueReview();
    expect(readReview(kid).remembered).toHaveLength(1);
    both();
    const card = screen.getByRole("region", { name: easier });
    expect(card.textContent).toContain(tag);
    expect(card.textContent).toContain(title);
    const parent = screen.getByRole("region", { name: week });
    expect(parent.textContent).toContain(count);
    expect(parent.textContent).toContain(title);
  });

  it("a same-day replay is practice, not remembering, on both screens", () => {
    recordForReview(done(today, 1));
    recordForReview(done(today, 1));
    both();
    expect(screen.queryByRole("region", { name: "Got easier" })).toBeNull();
    expect(screen.getByRole("region", { name: "This week's growth" }).textContent).toContain("0reviews remembered");
  });

  it("a review that goes badly is not counted as remembered", () => {
    recordForReview(done(addDays(today, -1), 1));
    recordForReview(done(today, 0.4));
    both();
    expect(screen.getByRole("region", { name: "This week's growth" }).textContent).toContain("0reviews remembered");
  });
});
