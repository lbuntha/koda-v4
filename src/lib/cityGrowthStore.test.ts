import { expect, it } from "vitest";
import { growthAt } from "./cityGrowth";
import { installCityGrowth, readGrowth } from "./cityGrowthStore";
import { LearningLog } from "./learning/learningLog";
import type { LearningEvent } from "./learning/events";

it("saves a finished book for its reader and keeps the stage after the event ring rolls over", () => {
  const stop = installCityGrowth();
  const event = {
    learnerId: "reader", type: "reading_finished", skillId: "koda-library",
    lessonId: "river@1", localDay: "2026-12-22", ts: "2026-12-22T09:00:00Z",
    id: "river-1", sessionId: "test", seq: 1, durationMs: 60000, pageCount: 4, pagesSeen: 4,
  } as LearningEvent;
  try {
    LearningLog.record(event);
    LearningLog.record({ ...event, id: "river-2" });
    for (let i = 23; i <= 30; i++) {
      LearningLog.record({ ...event, id: "preview-" + i, entry: "preview",
        localDay: "2026-12-" + i, ts: "2026-12-" + i + "T09:00:00Z" });
    }
    expect(LearningLog.deviceEvents().some(e => e.id === event.id)).toBe(false);
    expect(growthAt(readGrowth("reader"), "library", "2026-12-31").stage).toBe(1);
    expect(readGrowth("sibling")).toEqual({});
  } finally {
    stop();
    LearningLog.clear();
    localStorage.clear();
  }
});
