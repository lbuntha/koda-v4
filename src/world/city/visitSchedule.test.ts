import { schoolHours } from "./schoolHours";
import { expect, it } from "vitest";
import { CHILD_SETTINGS_DEFAULTS } from "../../lib/childSettings";
import { earnedDays, growthAt, mergeGrowth } from "../../lib/cityGrowth";
import type { LearningEvent } from "../../lib/learning/events";
import { visitWindows, type Visit } from "./visitSchedule";

const book = { learnerId: "a", localDay: "2026-12-22", type: "reading_finished", lessonId: "river@1", skillId: "koda-library" } as LearningEvent;
it("grows overnight once and stays grown across missed days and device replays", () => {
  const days = mergeGrowth(earnedDays(book), earnedDays(book));
  expect(growthAt(days, "library", book.localDay)).toEqual({ stage: 0, lastNight: null, growingTonight: true });
  expect(growthAt(days, "library", "2027-01-12")).toEqual({ stage: 1, lastNight: book.localDay, growingTonight: false });
  expect(mergeGrowth(days, {library:["2026-12-26","2026-12-23","2026-12-24","bad"]}).library)
    .toEqual(["2026-12-22","2026-12-23","2026-12-24"]);
});
it("only counts relevant finished work", () => {
  expect(earnedDays({ ...book, entry: "preview" })).toEqual({});
  expect(earnedDays({ ...book, type: "page_read" } as LearningEvent)).toEqual({});
  for (const [skillId, places] of Object.entries({ science:["science"], addition:["school","shop"], "market-day":["shop"], "koda-trace":["school"] })) {
    expect(Object.keys(earnedDays({ ...book, type:"lesson_completed", skillId } as LearningEvent))).toEqual(places);
  }
});
const visit: Visit = { id:"story", kind:"visitor", place:"library", firstDay:"2026-12-22", repeatDays:7,
  startMinute:360, endMinute:1260 };
const settings = { ...CHILD_SETTINGS_DEFAULTS, allowedHours:{from:7,to:19} };
it("returns on the next cycle with school and bedtime excluded", () => {
  for (const day of [15, 23]) expect(visitWindows(visit, new Date(2026,11,day), settings)).toEqual([]);
  for (const day of [22,29]) expect(visitWindows(visit, new Date(2026,11,day), settings))
    .toEqual([{ day:"2026-12-"+day, start:1020, end:1140 }]);
  expect(visitWindows(visit, new Date(2026,11,22), {...settings, allowedHours:{from:8,to:16}})).toEqual([]);
});

it("uses the configured days, half-day split and minute boundaries", () => {
  const school = schoolHours({ "world.school.start":"07:30", "world.school.split":"11:45", "world.school.end":"16:15" });
  const date = new Date(2026,11,22);
  const day = "2026-12-22";
  expect(visitWindows(visit, date, settings, school)).toEqual([{day,start:420,end:450},{day,start:975,end:1140}]);
  expect(visitWindows(visit, date, {...settings,schoolShift:"morning"}, school)[1].start).toBe(705);
  expect(visitWindows(visit, date, {...settings,schoolShift:"afternoon"}, school)[0].end).toBe(705);
  expect(visitWindows(visit, date, settings, schoolHours({"world.school.tuesday":false}))).toEqual([{day,start:420,end:1140}]);
});
