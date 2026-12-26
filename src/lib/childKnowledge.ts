import { MASTERY_ACCURACY, MIN_EVIDENCE, type ConceptMastery } from "./learning/mastery";
import { READING_QUIZ_PARTS, needsHelp, type ChildReport, type ReadingSummary } from "./childReport";

/**
 * What a child knows, place by place (Math, Writing, a language…), in the
 * words a parent uses: they know it, they are learning it, or they need help.
 *
 * The engine's four bands become three here on purpose. "Practising" and "just
 * started" differ in how much evidence there is, which matters to the engine
 * and not to a parent choosing what to do tonight.
 */

export const KNOW_GROUPS = ["knows", "learning", "help"] as const;
export type KnowGroup = (typeof KNOW_GROUPS)[number];
export type KnowCounts = Record<KnowGroup, number>;

/** One word for a whole place. "started" says there is too little to judge yet. */
export type KnowLevel = "well" | "growing" | "help" | "started";

export const groupOf = (concept: ConceptMastery): KnowGroup =>
  concept.status === "mastered" ? "knows" : concept.status === "struggling" ? "help" : "learning";

/** Full marks: half of it known already, and hardly any of it going badly. */
const WELL_SHARE = 1 / 2;
const WELL_HELP_SHARE = 1 / 5;

export function levelOf({ knows, learning, help }: KnowCounts): KnowLevel {
  if (knows + help === 0) return "started";
  const all = knows + learning + help;
  if (needsHelp(help, knows + help)) return "help";
  return knows / all >= WELL_SHARE && help / (knows + help) <= WELL_HELP_SHARE ? "well" : "growing";
}

/** Whether there is any reading to speak of. */
export const hasRead = (reading: ReadingSummary | undefined): reading is ReadingSummary =>
  reading !== undefined && (reading.readingDays > 0 || readingScore(reading).answered > 0);

/** Reading has no lessons to count, so its word comes from the quizzes after a book. */
export function readingLevel(reading: ReadingSummary): KnowLevel {
  const { answered, right } = readingScore(reading);
  if (answered < MIN_EVIDENCE) return "started";
  const share = right / answered;
  if (share >= MASTERY_ACCURACY) return "well";
  return share >= 0.5 ? "growing" : "help";
}

export function readingScore(reading: ReadingSummary): { answered: number; right: number } {
  let answered = 0;
  let right = 0;
  for (const part of READING_QUIZ_PARTS) {
    answered += reading.quiz[part]?.answered ?? 0;
    right += reading.quiz[part]?.correctFirstTry ?? 0;
  }
  return { answered, right };
}

export interface PlaceKnowledge {
  /** The Learn place, or `OTHER_PLACE` for lessons no place claims. */
  id: string;
  counts: KnowCounts;
  level: KnowLevel;
  groups: Record<KnowGroup, ConceptMastery[]>;
}

export const OTHER_PLACE = "other";

/** The report's lessons sorted into places, in the order the places are given; unclaimed lessons last. */
export function knowledgeByPlace(
  report: Pick<ChildReport, "concepts" | "skillsOf">,
  places: readonly string[],
  placeOf: (skillId: string) => string | null,
): PlaceKnowledge[] {
  const found = new Map<string, Record<KnowGroup, ConceptMastery[]>>();
  for (const concept of report.concepts) {
    if (concept.questionsAnswered === 0) continue;
    const place = (report.skillsOf[concept.conceptKey] ?? [])
      .map(placeOf)
      .find((id): id is string => id !== null && places.includes(id)) ?? OTHER_PLACE;
    const groups = found.get(place) ?? { knows: [], learning: [], help: [] };
    groups[groupOf(concept)].push(concept);
    found.set(place, groups);
  }
  return [...places, OTHER_PLACE].flatMap((id) => {
    const groups = found.get(id);
    if (!groups) return [];
    const counts = { knows: groups.knows.length, learning: groups.learning.length, help: groups.help.length };
    return [{ id, counts, level: levelOf(counts), groups }];
  });
}
