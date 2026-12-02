import { beforeEach, describe, expect, it } from "vitest";
import { KhmerPathProgress, progressId } from "./progress";
import { Missed } from "./missed";
import { pathSkillId } from "./learning";
import { doneCount } from "./path";
import { PATH_LETTERS } from "./letters";

describe("progress per course", () => {
  beforeEach(() => localStorage.clear());

  it("keeps a Khmer child's progress where it always was", () => {
    KhmerPathProgress.mark("ka", "meet", 1);
    KhmerPathProgress.mark("ka", "find", 2);
    KhmerPathProgress.mark("ka", "trace", 3);
    const km = KhmerPathProgress.forCourse("km").all();
    expect(km.ka).toEqual({ meet: 1, find: 2, trace: 3 });
    expect(doneCount(km, PATH_LETTERS)).toBe(doneCount(KhmerPathProgress.all(), PATH_LETTERS));
    expect(progressId("km", "ka")).toBe("ka");
  });

  it("never mixes two courses' stops with the same id", () => {
    KhmerPathProgress.forCourse("en").mark("check-1", "find", 5);
    expect(KhmerPathProgress.forCourse("km").all()["check-1"]).toBeUndefined();
    expect(KhmerPathProgress.forCourse("en").all()["check-1"].find).toBe(5);
    expect(progressId("en", "check-1")).toBe("en:check-1");
  });

  it("names each course's practice, Khmer as before", () => {
    expect(pathSkillId("km")).toBe("koda-khmer-path");
    expect(pathSkillId("en")).toBe("koda-path-en");
  });
});

describe("missed letters", () => {
  beforeEach(() => localStorage.clear());

  it("lists a course's missed letters newest first, until found again", () => {
    Missed.mark("en", "a", 1);
    Missed.mark("en", "b", 2);
    expect(Missed.recent("en", 3)).toEqual(["b", "a"]);
    Missed.clear("en", "a");
    expect(Missed.recent("en", 3)).toEqual(["b"]);
    expect(Missed.recent("km", 3)).toEqual([]);
  });
});
