import { describe, expect, it } from "vitest";
import { describeActivitySmoke, describeSkillContract } from "../kit/testing";
import { skill } from ".";
import { lessonIcons, lessonIconTones } from "../../components/ui/lessonIcons";
import { SVG_ASSET_IDS } from "../../assets/svg/ids";
import course from "../../curriculum/course.json";
import voice from "./voice.json";
import en from "./locales/en.json";
import { TOPICS } from "./internal/values";
import { THEMES } from "./internal/board";

describeSkillContract(skill);
describeActivitySmoke(skill);

type Q = { practice?: boolean; topic?: string; mix?: { topic?: string; topics?: string[] }[] };
const question = (lesson: (typeof skill.lessons)[number]) => (lesson.params as { question: Q }).question;
const isPracticeLesson = (lesson: (typeof skill.lessons)[number]): boolean => Boolean(question(lesson).practice);
const grade = (lesson: (typeof skill.lessons)[number]): number => Number(lesson.curricula?.KH?.slice(1));

describe("Tile Match registration", () => {
  it("ships 60 teaching and 6 practice lessons over Grades 1–6, as a draft", () => {
    expect(skill.lessons).toHaveLength(66);
    expect(skill.lessons.filter(isPracticeLesson)).toHaveLength(6);
    expect(skill.lessons.map((l) => (l.params as { level: number }).level)).toEqual(Array.from({ length: 66 }, (_, i) => i + 1));
    expect([...new Set(skill.lessons.map(grade))]).toEqual([1, 2, 3, 4, 5, 6]);
    expect(Object.keys(skill.activities)).toEqual(["board"]);
    expect(skill.manifest.status).toBe("draft");
  });

  it("gives every grade ten teaching lessons and its practice last", () => {
    for (let g = 1; g <= 6; g += 1) {
      const lessons = skill.lessons.filter((l) => grade(l) === g);
      expect(lessons, `grade ${g}`).toHaveLength(11);
      expect(isPracticeLesson(lessons[10]), `grade ${g}`).toBe(true);
    }
  });

  it("fits each grade's ages: Grade 1 is 6–7, Grade 6 is 11–12", () => {
    for (const lesson of skill.lessons) expect(lesson.ageBand, lesson.id).toEqual([grade(lesson) + 5, grade(lesson) + 6]);
  });

  it("names only topics, icons, tones, art and a thumbnail that exist", () => {
    const tones = Object.keys(lessonIconTones).filter((t) => t !== "amber");
    for (const lesson of skill.lessons) {
      const q = question(lesson);
      for (const name of [q.topic, ...(q.mix ?? []).flatMap((m) => m.topics ?? [m.topic])].filter(Boolean)) {
        expect(Object.keys(TOPICS), lesson.id).toContain(name);
      }
      expect(Object.keys(lessonIcons), lesson.id).toContain(lesson.iconName);
      expect(tones, lesson.id).toContain(lesson.iconTone);
      expect(SVG_ASSET_IDS, lesson.id).toContain(lesson.icon);
    }
    expect(SVG_ASSET_IDS).toContain(skill.manifest.thumbnail);
  });

  it("ships every picture its themes name", () => {
    const art = new Set(skill.assets);
    for (const id of Object.values(THEMES).flat()) expect(art, id).toContain(id);
  });

  it("requires concepts taught earlier in the skill or declared by the manifest", () => {
    const known = new Set(skill.manifest.requires ?? []);
    for (const lesson of skill.lessons) {
      for (const need of lesson.requires ?? []) expect(known, `${lesson.id} needs ${need}`).toContain(need);
      if (lesson.conceptKey) known.add(lesson.conceptKey);
    }
    expect(new Set(skill.lessons.map((l) => l.conceptKey))).toEqual(new Set(skill.manifest.teaches));
  });

  it("never locks a lesson on a concept its own grade teaches later", () => {
    skill.lessons.forEach((lesson, i) => {
      const taught = new Set(skill.lessons.filter((l) => grade(l) === grade(lesson)).map((l) => l.conceptKey));
      const earlier = new Set(skill.lessons.slice(0, i).filter((l) => grade(l) === grade(lesson)).map((l) => l.conceptKey));
      for (const need of lesson.requires ?? []) if (taught.has(need)) expect(earlier, `${lesson.id} waits on ${need}`).toContain(need);
    });
  });

  it("titles practice as practice, and flags it in params", () => {
    for (const lesson of skill.lessons) expect(lesson.title.startsWith("Practice:"), lesson.id).toBe(isPracticeLesson(lesson));
  });

  it("declares every spoken prompt word for word, and each lesson's prompt is one of them", () => {
    expect(voice.prompts).toEqual(Object.values(en.prompt));
    for (const lesson of skill.lessons) {
      expect(voice.prompts, lesson.id).toContain((lesson.params as { play: { audioPrompt: string } }).play.audioPrompt);
    }
  });
});

describe("Tile Match in the course", () => {
  const units = (course as { units: { lessons: string[]; title: string }[] }).units;
  const ours = units.filter((u) => u.lessons.some((ref) => ref.startsWith("tile-match/")));

  it("places every lesson exactly once, in level order", () => {
    expect(ours.flatMap((u) => u.lessons)).toEqual(skill.lessons.map((l) => `tile-match/${l.id}`));
  });

  it("keeps teaching and practice in separate units, one pair per grade", () => {
    expect(ours).toHaveLength(12);
    ours.forEach((unit, i) => {
      const practice = unit.lessons.map((ref) => skill.lessons.find((l) => `tile-match/${l.id}` === ref)!).map(isPracticeLesson);
      expect(new Set(practice), unit.title).toEqual(new Set([i % 2 === 1]));
    });
  });
});
