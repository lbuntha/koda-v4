import { describe, expect, it } from "vitest";
import { describeActivitySmoke, describeSkillContract } from "../kit/testing";
import { skill } from ".";
import { lessonIcons, lessonIconTones } from "../../components/ui/lessonIcons";
import { SVG_ASSET_IDS } from "../../assets/svg/ids";
import course from "../../curriculum/course.json";
import voice from "./voice.json";
import en from "./locales/en.json";

describeSkillContract(skill);
describeActivitySmoke(skill);

const question = (lesson: (typeof skill.lessons)[number]) =>
  (lesson.params as { question: { practice?: boolean; mode?: string; mix?: unknown[] } }).question;
const isPracticeLesson = (lesson: (typeof skill.lessons)[number]): boolean => Boolean(question(lesson).practice);
const grade = (lesson: (typeof skill.lessons)[number]): number => Number(lesson.curricula?.KH?.slice(1));

describe("Reverse Math registration", () => {
  it("ships 45 teaching and 6 practice lessons over Grades 1–6, as a draft", () => {
    expect(skill.lessons).toHaveLength(51);
    expect(skill.lessons.filter(isPracticeLesson)).toHaveLength(6);
    expect(skill.lessons.map((l) => (l.params as { level: number }).level)).toEqual(Array.from({ length: 51 }, (_, i) => i + 1));
    expect([...new Set(skill.lessons.map(grade))]).toEqual([1, 2, 3, 4, 5, 6]);
    expect(Object.keys(skill.activities)).toEqual(["machine", "story"]);
    expect(skill.manifest.status).toBe("draft");
  });

  it("gives every grade its own practice lesson, last in the grade", () => {
    for (let g = 1; g <= 6; g += 1) {
      const lessons = skill.lessons.filter((l) => grade(l) === g);
      expect(lessons.filter(isPracticeLesson), `grade ${g}`).toHaveLength(1);
      expect(isPracticeLesson(lessons[lessons.length - 1]), `grade ${g}`).toBe(true);
    }
  });

  it("fits each grade's ages: Grade 1 is 6–7, Grade 6 is 11–12", () => {
    for (const lesson of skill.lessons) expect(lesson.ageBand, lesson.id).toEqual([grade(lesson) + 5, grade(lesson) + 6]);
  });

  it("names only icons, tones, art and a thumbnail that exist", () => {
    const tones = Object.keys(lessonIconTones).filter((t) => t !== "amber");
    for (const lesson of skill.lessons) {
      expect(Object.keys(lessonIcons), lesson.id).toContain(lesson.iconName);
      expect(tones, lesson.id).toContain(lesson.iconTone);
      expect(SVG_ASSET_IDS, lesson.id).toContain(lesson.icon);
    }
    expect(SVG_ASSET_IDS).toContain(skill.manifest.thumbnail);
  });

  it("requires concepts taught earlier in the skill or declared by the manifest", () => {
    const known = new Set(skill.manifest.requires ?? []);
    for (const lesson of skill.lessons) {
      for (const need of lesson.requires ?? []) expect(known, `${lesson.id} needs ${need}`).toContain(need);
      if (lesson.conceptKey) known.add(lesson.conceptKey);
    }
    expect(new Set(skill.lessons.map((l) => l.conceptKey))).toEqual(new Set(skill.manifest.teaches));
  });

  it("never locks a lesson on a concept its own grade teaches later (or only it teaches)", () => {
    // A graded skill gates on in-grade concepts only, so this is the rule that
    // keeps every grade's path open from its first lesson.
    skill.lessons.forEach((lesson, i) => {
      const sameGrade = skill.lessons.filter((l) => grade(l) === grade(lesson));
      const taught = new Set(sameGrade.map((l) => l.conceptKey));
      const earlier = new Set(skill.lessons.slice(0, i).filter((l) => grade(l) === grade(lesson)).map((l) => l.conceptKey));
      for (const need of lesson.requires ?? []) {
        if (taught.has(need)) expect(earlier, `${lesson.id} waits on ${need}`).toContain(need);
      }
    });
  });

  it("titles practice as practice, and flags it in params", () => {
    for (const lesson of skill.lessons) expect(lesson.title.startsWith("Practice:"), lesson.id).toBe(isPracticeLesson(lesson));
  });

  it("sends story lessons to the story activity and the rest to the machine", () => {
    for (const lesson of skill.lessons) {
      if (isPracticeLesson(lesson)) continue;
      expect(lesson.activity, lesson.id).toBe(question(lesson).mode === "story" ? "reverse-math/story" : "reverse-math/machine");
    }
  });

  it("declares a recorded prompt for every mode, word for word", () => {
    expect(voice.prompts).toEqual(Object.values(en.prompt));
  });
});

describe("Reverse Math in the course", () => {
  const units = (course as { units: { lessons: string[]; title: string }[] }).units;
  const ours = units.filter((u) => u.lessons.some((ref) => ref.startsWith("reverse-math/")));

  it("places every lesson exactly once, in level order", () => {
    expect(ours.flatMap((u) => u.lessons)).toEqual(skill.lessons.map((l) => `reverse-math/${l.id}`));
  });

  it("keeps teaching and practice in separate units, one pair per grade", () => {
    expect(ours).toHaveLength(12);
    ours.forEach((unit, i) => {
      const practice = unit.lessons.map((ref) => skill.lessons.find((l) => `reverse-math/${l.id}` === ref)!).map(isPracticeLesson);
      expect(new Set(practice), unit.title).toEqual(new Set([i % 2 === 1]));
    });
  });

  it("comes in one run, after every skill before it", () => {
    // Skills added later (Market Day) append their units after Reverse Math's.
    const first = units.findIndex((u) => u.lessons.some((ref) => ref.startsWith("reverse-math/")));
    const run = units.slice(first);
    const last = run.findIndex((u) => !u.lessons.some((ref) => ref.startsWith("reverse-math/")));
    const own = last < 0 ? run : run.slice(0, last);
    expect(own.every((u) => u.lessons.every((ref) => ref.startsWith("reverse-math/")))).toBe(true);
    expect(run.slice(own.length).some((u) => u.lessons.some((ref) => ref.startsWith("reverse-math/")))).toBe(false);
  });
});
