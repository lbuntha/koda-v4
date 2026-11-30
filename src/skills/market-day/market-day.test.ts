import { describe, expect, it } from "vitest";
import { describeActivitySmoke, describeSkillContract } from "../kit/testing";
import { skill } from ".";
import { lessonIcons, lessonIconTones } from "../../components/ui/lessonIcons";
import { SVG_ASSET_IDS } from "../../assets/svg/ids";
import course from "../../curriculum/course.json";
import voice from "./voice.json";
import en from "./locales/en.json";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

describeSkillContract(skill);
describeActivitySmoke(skill);

type Q = { practice?: boolean; mode?: string; modes?: string[]; currencies?: string[] };
const question = (l: (typeof skill.lessons)[number]) => (l.params as { question: Q }).question;
const isPracticeLesson = (l: (typeof skill.lessons)[number]) => Boolean(question(l).practice);

describe("Market Day registration", () => {
  it("ships 29 teaching and 5 practice lessons as a draft, levels in order", () => {
    expect(skill.lessons).toHaveLength(34);
    expect(skill.lessons.filter(isPracticeLesson)).toHaveLength(5);
    expect(skill.lessons.map((l) => (l.params as { level: number }).level)).toEqual(Array.from({ length: 34 }, (_, i) => i + 1));
    expect(Object.keys(skill.activities)).toEqual(["notes", "pay", "stall", "till"]);
    expect(skill.manifest.status).toBe("draft");
  });

  it("puts every practice lesson after every teaching lesson", () => {
    const first = skill.lessons.findIndex(isPracticeLesson);
    expect(skill.lessons.slice(first).every(isPracticeLesson)).toBe(true);
  });

  it("teaches both currencies: no lesson pins one", () => {
    for (const l of skill.lessons) expect(question(l).currencies, l.id).toBeUndefined();
  });

  const art = new Set<string>([...SVG_ASSET_IDS, ...(skill.assets ?? [])]);

  it("names only icons, tones, art and a thumbnail that exist", () => {
    const tones = Object.keys(lessonIconTones).filter((t) => t !== "amber");
    for (const l of skill.lessons) {
      expect(Object.keys(lessonIcons), l.id).toContain(l.iconName);
      expect(tones, l.id).toContain(l.iconTone);
      expect([...art], l.id).toContain(l.icon);
    }
    expect(SVG_ASSET_IDS).toContain(skill.manifest.thumbnail);
  });

  it("requires only concepts taught earlier or declared by the manifest", () => {
    const known = new Set(skill.manifest.requires ?? []);
    for (const l of skill.lessons) {
      for (const need of l.requires ?? []) expect(known, `${l.id} needs ${need}`).toContain(need);
      if (l.conceptKey) known.add(l.conceptKey);
    }
    expect(new Set(skill.lessons.map((l) => l.conceptKey))).toEqual(new Set(skill.manifest.teaches));
  });

  it("puts every lesson in exactly one course unit, practice last", () => {
    const units = course.units.filter((u) => u.lessons.some((id) => id.startsWith("market-day/")));
    const ids = units.flatMap((u) => u.lessons);
    expect(ids).toEqual(skill.lessons.map((l) => `market-day/${l.id}`));
    expect(units[units.length - 1].lessons.every((id) => id.includes("/practice-"))).toBe(true);
    for (const u of units) expect([...art], u.id).toContain(u.icon);
  });

  it("declares its fixed read-aloud lines word for word", () => {
    expect(voice.prompts).toEqual(Object.values(en.prompt).filter((p) => !p.includes("{")));
  });
});

describe("Market Day art", () => {
  const dir = join(process.cwd(), "src/skills/market-day/assets");
  const files = readdirSync(dir).filter((f) => f.endsWith(".svg"));

  it("registers every drawing under market-day-<name>", () => {
    for (const f of files) expect(skill.assets).toContain(`market-day-${f.replace(".svg", "")}`);
  });

  it("draws on a 128 box, prefixes every gradient id, and uses no yellow", () => {
    for (const f of files) {
      const text = readFileSync(join(dir, f), "utf8");
      expect(text, f).toContain('viewBox="0 0 128 128"');
      for (const [, id] of text.matchAll(/id="([^"]+)"/g)) expect(id, f).toMatch(/^md[A-Z]/);
      expect(text.toUpperCase(), f).not.toMatch(/#(FDE68A|FEF08A|FACC15|EAB308|FDE047|FEF3C7|FBBF24|F59E0B)/);
    }
  });
});
