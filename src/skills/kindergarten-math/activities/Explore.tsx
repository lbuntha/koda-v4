import React, { useCallback } from "react";
import type { ActivityProps } from "../../types";
import type { Pace } from "../../kit";
import { TapRound } from "../../kit/early";
import { isWide, LiveScene, Tile } from "../boards";
import { textOf, words } from "../internal/say";
import { roundOf, type Params } from "../internal/setup";
import { tapQuestion } from "../internal/tapQuestions";

/** Look at the picture, then tap the answer. */
export const Explore: React.FC<ActivityProps<Params>> = ({ params, lesson, koda, level, onComplete }) => {
  const build = useCallback((index: number, pace?: Pace) => tapQuestion(params, index, pace), [params]);
  return (
    <TapRound koda={koda} level={level} lesson={lesson} onComplete={onComplete} title="Kindergarten Math"
      {...roundOf(params, lesson)} yes={words.yes} build={build} text={textOf} Art={Tile} WideArt={LiveScene} isWide={isWide} />
  );
};
