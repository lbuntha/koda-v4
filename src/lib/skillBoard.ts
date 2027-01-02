import type { GameKind } from "../skills/types";

/**
 * The Skills page's list, as plain data: what is shown, in what order, under
 * which heading. Kept out of the component so the rules can be read and tested
 * on their own.
 */
export interface BoardSkill {
  id: string;
  /** The name on screen, with its grade when it is one grade's course. */
  title: string;
  /** What else a search should find: the short line, the subject, the shelf. */
  about: string;
  grade?: number;
  game?: GameKind;
  subjectId: string;
  published: boolean;
  ages: readonly [number, number];
  /** First and last grade its lessons are for. */
  span?: readonly [number, number];
  lessons: number;
  learners?: number;
  publishedAt: number;
}

export type BoardStatus = "all" | "published" | "draft";
export type BoardSort = "name" | "newest" | "learners" | "lessons";
export type BoardGroup = "subject" | "grade" | "status" | "none";

export interface BoardFilter {
  query: string;
  status: BoardStatus;
  subject: string;
  /** null is every grade. */
  grade: number | null;
}

export const NO_FILTER: BoardFilter = { query: "", status: "all", subject: "all", grade: null };

const inGrade = (skill: BoardSkill, grade: number): boolean =>
  skill.grade !== undefined ? skill.grade === grade : !!skill.span && grade >= skill.span[0] && grade <= skill.span[1];

export function filterBoard(skills: readonly BoardSkill[], filter: BoardFilter): BoardSkill[] {
  const words = filter.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return skills.filter((skill) => {
    const text = `${skill.title} ${skill.about} ${skill.id}`.toLowerCase();
    return words.every((word) => text.includes(word))
      && (filter.status === "all" || (filter.status === "published") === skill.published)
      && (filter.subject === "all" || skill.subjectId === filter.subject)
      && (filter.grade === null || inGrade(skill, filter.grade));
  });
}

const byName = (a: BoardSkill, b: BoardSkill) => a.title.localeCompare(b.title, undefined, { numeric: true });

export function sortBoard(skills: readonly BoardSkill[], sort: BoardSort): BoardSkill[] {
  const figure = { name: () => 0, newest: (s: BoardSkill) => s.publishedAt, learners: (s: BoardSkill) => s.learners ?? 0, lessons: (s: BoardSkill) => s.lessons }[sort];
  return [...skills].sort((a, b) => figure(b) - figure(a) || byName(a, b));
}

/** Headings in the order of `subjects`, by grade with the many-grade skills last, or drafts first. */
export function groupBoard(skills: readonly BoardSkill[], group: BoardGroup, subjects: readonly string[]): { key: string; skills: BoardSkill[] }[] {
  const keyOf = (skill: BoardSkill): string => {
    if (group === "subject") return skill.subjectId;
    if (group === "grade") return skill.grade === undefined ? "several" : String(skill.grade);
    if (group === "status") return skill.published ? "published" : "draft";
    return "all";
  };
  const place = (key: string): number => {
    if (group === "subject") { const at = subjects.indexOf(key); return at < 0 ? subjects.length : at; }
    if (group === "grade") return key === "several" ? 99 : Number(key);
    return key === "draft" ? 0 : 1;
  };
  const groups = new Map<string, BoardSkill[]>();
  for (const skill of skills) groups.set(keyOf(skill), [...(groups.get(keyOf(skill)) ?? []), skill]);
  return [...groups].map(([key, list]) => ({ key, skills: list })).sort((a, b) => place(a.key) - place(b.key));
}
