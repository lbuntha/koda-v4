import { describe, expect, it } from "vitest";

import { SKILLS } from "../skills/registry";
import { withGrade } from "./grades";
import { translate } from "./i18n";
import { SkillStoreAPI, type InstalledSkill } from "./skillStore";

describe("skill names", () => {
  it("says the grade beside a one-grade course, and nothing beside a skill that spans grades", () => {
    const t = (key: string, vars?: Record<string, string | number>) => translate(key, vars, "en");
    expect(withGrade(t, "Math Builders", 0)).toBe("Math Builders · Kindergarten");
    expect(withGrade(t, "", -1)).toBe("Pre-K");
    expect(withGrade(t, "Addition", undefined)).toBe("Addition");
  });

  it("never gives two courses the same name and grade", () => {
    const names = SKILLS.map(({ manifest }) => `${manifest.name}|${manifest.grade}`);
    expect(new Set(names).size).toBe(names.length);
  });

  it("replaces a saved copy of the old line, and keeps an operator's own", () => {
    const skill = { id: "line-test", name: "Line", version: "1", description: "", category: "core", author: "", isEnabled: true, iconName: "Shapes", features: [], tagline: "Old line." } as unknown as InstalledSkill;
    const saved = () => SkillStoreAPI.getSkill("line-test")?.tagline;
    SkillStoreAPI.registerSkill(skill);
    SkillStoreAPI.registerSkill({ ...skill, tagline: "New line.", previousTagline: "Old line." });
    expect(saved()).toBe("New line.");
    SkillStoreAPI.registerSkill({ ...skill, tagline: "Newer line.", previousTagline: "Something else." });
    expect(saved()).toBe("New line.");
  });

  it("drops a saved copy of a renamed skill's old title, and keeps an operator's own", () => {
    const skill = { id: "title-test", name: "New name", version: "1", description: "", category: "core", author: "", isEnabled: true, iconName: "Shapes", features: [] } as unknown as InstalledSkill;
    const saved = () => SkillStoreAPI.getSkill("title-test")?.title;
    SkillStoreAPI.registerSkill({ ...skill, title: "Old title" });
    SkillStoreAPI.registerSkill({ ...skill, previousTitle: "Something else" });
    expect(saved()).toBe("Old title");
    SkillStoreAPI.registerSkill({ ...skill, previousTitle: "Old title" });
    expect(saved()).toBeUndefined();
  });
});
