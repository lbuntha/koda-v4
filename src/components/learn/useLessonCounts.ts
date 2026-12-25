import { useMemo } from "react";
import { getCourseLessons } from "../../curriculum";
import { lessonsBySubject } from "../../lib/learning/lessonsBySubject";
import { useSubjects } from "../../lib/subjects";
import { useAudienceViewer } from "../../skills/viewer";
import { useLearnTiles, type LearnTile } from "./LearnTiles";

export interface SubjectCount { tile: LearnTile; count: number }

/** Finished lessons by subject, most first, each with its Discovery tile (the owner's name, picture and colour). */
export function useLessonCounts(completedLevels: Readonly<Record<number, number>> | undefined): { total: number; subjects: SubjectCount[]; other: number } {
  const tiles = useLearnTiles();
  const { assignments } = useSubjects();
  const viewer = useAudienceViewer();
  return useMemo(() => {
    const { total, bySubject, other } = lessonsBySubject(completedLevels ?? {}, getCourseLessons(viewer), assignments);
    const subjects = tiles.flatMap((tile) => {
      const count = tile.id.startsWith("subject:") ? bySubject.get(tile.id.slice("subject:".length)) : undefined;
      return count ? [{ tile, count }] : [];
    }).sort((a, b) => b.count - a.count);
    /* A subject with no tile of its own (hidden in Discovery) is still counted. */
    const shown = subjects.reduce((sum, s) => sum + s.count, 0);
    return { total, subjects, other: Math.max(other, total - shown) };
  }, [tiles, assignments, viewer, completedLevels]);
}
