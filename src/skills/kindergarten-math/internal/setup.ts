import type { ActivityLesson } from "../../types";
import type { BuildMode, SortMode, TapMode } from "./modes";
import { words } from "./say";

interface Setup { mode?: TapMode | BuildMode | SortMode; modes?: TapMode[]; practice?: boolean; questionsPerRound?: number }
/** A lesson's settings: authored under `question`, or flat from an activity's defaults. */
export interface Params extends Setup { question?: Setup }

export const setupOf = (params: Params): Setup => ({ ...params, ...params.question });

/** What every board here hands to the early round. */
export function roundOf(params: Params, lesson?: ActivityLesson) {
  const setup = setupOf(params);
  return {
    total: setup.questionsPerRound ?? 3,
    practising: Boolean(setup.practice || lesson?.practice),
    words: { watch: words.watch, yourTurn: words.turn },
  };
}
