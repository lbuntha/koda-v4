import type { ActivityLesson } from "../../types";
import { isPractice } from "../../kit";
import type { WordSetup } from "./questions";
import { tWords } from "./i18n";

export interface WordParams extends WordSetup {
  questionsPerRound?: number;
  question?: WordSetup & { questionsPerRound?: number };
}

/** The lesson's own numbers over the activity's defaults. */
export const mergedSetup = (params: WordParams): WordSetup & { questionsPerRound?: number } => ({ ...params, ...params.question });

export function setupFrom(params: WordParams, lesson?: ActivityLesson) {
  const setup = mergedSetup(params);
  return {
    setup: setup as WordSetup,
    total: Math.min(5, Math.max(2, setup.questionsPerRound ?? 3)),
    practising: isPractice(setup) || Boolean(lesson?.practice),
    words: { watch: tWords("watch"), yourTurn: tWords("yourTurn") },
  };
}
