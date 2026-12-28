import type { ActivityLesson } from "../../types";
import { isPractice } from "../../kit";
import type { EarlySetup } from "./questions";
import { tPre } from "./i18n";

export interface EarlyParams extends EarlySetup {
  questionsPerRound?: number;
  question?: EarlySetup & { questionsPerRound?: number };
}

/** The lesson's own numbers over the activity's defaults. */
export function setupFrom(params: EarlyParams, lesson?: ActivityLesson) {
  const setup = { ...params, ...params.question };
  return {
    setup: setup as EarlySetup,
    total: Math.min(5, Math.max(2, setup.questionsPerRound ?? 3)),
    practising: isPractice(setup) || Boolean(lesson?.practice),
    words: { watch: tPre("watch"), yourTurn: tPre("yourTurn") },
  };
}
