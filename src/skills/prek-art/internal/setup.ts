import type { ActivityLesson } from "../../types";
import { isPractice } from "../../kit";
import type { ArtSetup } from "./questions";
import { tArt } from "./i18n";

export interface ArtParams extends ArtSetup {
  questionsPerRound?: number;
  question?: ArtSetup & { questionsPerRound?: number };
}

/** The lesson's own numbers over the activity's defaults. */
export const mergedSetup = (params: ArtParams): ArtSetup & { questionsPerRound?: number } => ({ ...params, ...params.question });

export function setupFrom(params: ArtParams, lesson?: ActivityLesson) {
  const setup = mergedSetup(params);
  return {
    setup: setup as ArtSetup,
    total: Math.min(5, Math.max(2, setup.questionsPerRound ?? 3)),
    practising: isPractice(setup) || Boolean(lesson?.practice),
    words: { watch: tArt("watch"), yourTurn: tArt("yourTurn") },
  };
}
