import { describe, expect, it } from "vitest";
import { SKILLS, getSkill, loadSkill, loadedSkill, resolveActivity } from "./registry";

describe("skills load in two halves", () => {
  it("describes every skill before any game is loaded", () => {
    expect(SKILLS.map((skill) => skill.manifest.id)).toEqual([
      "counting", "addition", "subtraction", "multiplication", "division",
      "fractions", "observation", "bottle-sort", "color-sweeper", "cross-math",
      "dot-connect", "sudoku", "number-merge", "box-split", "category-sort", "measurement",
      "science", "reverse-math", "market-day", "tile-match", "tangram",
      "counting-adventure", "cube-play", "prek-math", "prek-words", "prek-art", "kindergarten-math", "kindergarten-community", "kindergarten-science", "kindergarten-english", "grade1-math", "grade1-english", "grade1-science", "grade1-community", "grade2-math", "grade2-english", "grade2-science", "grade2-community", "grade3-math", "grade3-science", "grade3-community", "grade3-english",
    ]);
    for (const skill of SKILLS) expect(skill.lessons.length, skill.manifest.id).toBeGreaterThan(0);
  });

  it("resolves an activity only once its skill has loaded", async () => {
    const ref = "addition/tray";
    if (!loadedSkill("addition")) expect(resolveActivity(ref)).toBeUndefined();
    const skill = await loadSkill("addition");
    expect(skill).toBeDefined();
    expect(resolveActivity(ref)?.component).toBeTypeOf("function");
    expect(await loadSkill("addition"), "loaded once and kept").toBe(skill);
  });

  it("gives the same description as the loaded skill, so the two cannot drift", async () => {
    for (const info of SKILLS) {
      const full = (await loadSkill(info.manifest.id))!;
      expect(full.manifest, info.manifest.id).toEqual(info.manifest);
      expect(full.lessons, info.manifest.id).toEqual(info.lessons);
      expect(full.features, info.manifest.id).toEqual(info.features);
      // Every lesson points at a game its skill (or another loaded one) really has.
      for (const lesson of info.lessons) {
        const [owner] = lesson.activity.split("/");
        await loadSkill(owner);
        expect(resolveActivity(lesson.activity), `${info.manifest.id}/${lesson.id} → ${lesson.activity}`).toBeDefined();
      }
    }
  });

  it("answers an unknown skill with nothing rather than an error", async () => {
    expect(getSkill("no-such-skill")).toBeUndefined();
    await expect(loadSkill("no-such-skill")).resolves.toBeUndefined();
    expect(resolveActivity("no-such-skill/tray")).toBeUndefined();
  });
});
