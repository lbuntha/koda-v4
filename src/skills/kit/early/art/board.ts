import type { ActivityLesson, KodaSDK, SkillResult } from "../../../types";
import type { Pace } from "../../round/pace";
import type { Line } from "../questions";
import type { Words } from "./pieces";

/** What a skill gives an art board: its questions and its words. */
export interface ArtBoardProps<Q> {
  koda: KodaSDK;
  level: number;
  lesson?: ActivityLesson;
  onComplete?(result: SkillResult): void;
  total: number;
  practising: boolean;
  words: { watch: string; yourTurn: string };
  /** Keep it the same between renders. */
  build(index: number, pace?: Pace): Q;
  text(line: Line): string;
  t: Words;
  title: string;
  /** Said when it is right, or when the child says it is done. */
  yes: string;
}
