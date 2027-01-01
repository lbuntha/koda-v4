import type { Catalog, CatalogLesson, CatalogSkill } from "../lib/learning/recommend";
import { getCourseLessons, isExtraLesson, isPracticeLesson } from "../curriculum";
import { visibleSkills } from "./registry";
import type { Viewer } from "./viewer";

/**
 * The registry, flattened into what the recommender needs.
 *
 * Kept here rather than inside `lib/learning` so the recommender stays free of
 * any dependency on the skill system — it can be unit-tested against a
 * hand-written catalog, and a future server-side recommender can be handed the
 * same JSON shape.
 *
 * Lessons come from the course, not straight from the skills, so that the
 * viewer's access rules and any disabled skill are already applied: the app can
 * never recommend a lesson the learner cannot open.
 */
export function buildCatalog(viewer: Viewer): Catalog {
  const course = getCourseLessons(viewer);
  /* What this learner can be taught here. A concept from a skill they are not offered can never be finished, so it holds nothing back. */
  const taught = new Set(course.map((l) => l.conceptKey));
  const offered = new Set(course.map((l) => l.skillId));
  const canBeTaught = (key: string) => taught.has(key);
  const lessons: CatalogLesson[] = course
    .filter((l) => Boolean(l.conceptKey))
    /*
     * Practice is never *recommended*. The recommender answers "what should
     * this child do next", and practice is not a next step — it is the same
     * techniques again with the help removed, taken up by a child who has
     * decided they want it. Offering it as the thing to do next inverts that,
     * and worse: a practice lesson mixes several concepts under one
     * `conceptKey`, so a recommender reading it as evidence of that one concept
     * draws the wrong conclusion from it.
     *
     * A run left half-finished is a different matter, and Home offers that
     * directly from `practiceProgress` rather than through the ladder.
     */
    .filter((l) => !isPracticeLesson(l) && !isExtraLesson(l))
    .map((l) => ({
      ref: `${l.skillId}/${l.id}`,
      skillId: l.skillId,
      lessonId: l.id,
      title: l.title,
      conceptKey: l.conceptKey as string,
      requires: (l.requires ?? []).filter(canBeTaught),
      levelNumber: l.levelNumber,
      ageBand: l.ageBand,
    }));

  const skills: CatalogSkill[] = visibleSkills(viewer).filter((p) => offered.has(p.manifest.id)).map((p) => ({
    skillId: p.manifest.id,
    name: p.manifest.name,
    teaches: p.manifest.teaches ?? [],
    requires: (p.manifest.requires ?? []).filter(canBeTaught),
    ageBand: p.manifest.audience?.ages,
  }));

  return { lessons, skills };
}
