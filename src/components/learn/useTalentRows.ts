import { useMemo } from "react";
import type { JournalDay } from "../../lib/learning/journal";
import { talentRows, type TalentRow } from "../../lib/learning/talent";
import { useSubjects } from "../../lib/subjects";
import { useLearnTiles } from "./LearnTiles";

/** Talent rows for these days, over the Discovery places as the admin arranged them. */
export function useTalentRows(days: readonly JournalDay[]): TalentRow[] {
  const tiles = useLearnTiles();
  const { assignments } = useSubjects();
  return useMemo(() => talentRows(days, tiles.map(({ id, label }) => ({ id, label })), assignments), [days, tiles, assignments]);
}

