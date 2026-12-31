import { describe, expect, it } from "vitest";
import { getCourseUnits } from "../curriculum";
import { translate } from "./i18n";
import { localizeUnit, skillAbout } from "./unitText";

const viewer = { age: 99, showAllSkills: true, isDeveloper: false };
const units = getCourseUnits(viewer);
const of = (...skills: string[]) => units.filter((unit) => skills.includes(unit.lessons[0].skillId));
const KHMER = /[ក-៿]/;

describe("unit names", () => {
  it("are Khmer for every unit of a skill in Khmer, with the part in front kept", () => {
    const found = of("prek-math", "prek-art", "grade1-math", "grade1-science", "grade2-math", "grade2-english");
    expect(found.length).toBeGreaterThan(70);
    for (const unit of found) {
      const [front, name] = localizeUnit(unit, "km").title.split("— ");
      expect(name, unit.title).toMatch(KHMER);
      expect(unit.title.startsWith(front), unit.title).toBe(true);
    }
  });

  it("stay English in English, and for a course in English only", () => {
    for (const unit of units) expect(localizeUnit(unit, "en")).toBe(unit);
    for (const unit of of("prek-words", "grade1-english")) expect(localizeUnit(unit, "km").title).toBe(unit.title);
  });

  it("describe each Pre-K unit in Khmer, from the same English as the course", () => {
    for (const unit of of("prek-math", "prek-art").filter((u) => u.title.includes("Pre-K"))) {
      expect(localizeUnit(unit, "km").description, unit.title).toMatch(KHMER);
      expect(translate(`skills.${unit.lessons[0].skillId}.units.${unit.id}.description`, undefined, "en")).toBe(unit.description);
    }
  });
});

it("says what a skill is about in Khmer where it can, and keeps the owner's English everywhere else", () => {
  expect(skillAbout("prek-math", "tagline", "Mine", "km")).toMatch(KHMER);
  expect(skillAbout("prek-art", "description", "Mine", "km")).toMatch(KHMER);
  expect(skillAbout("prek-math", "tagline", "Mine", "en")).toBe("Mine");
  expect(skillAbout("prek-words", "tagline", "Mine", "km")).toBe("Mine");
});
