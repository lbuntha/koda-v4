import React, { useCallback } from "react";
import type { ActivityProps } from "../../types";
import type { Pace } from "../../kit";
import { TapRound } from "../../kit/early";
import { tapQuestion } from "../internal/questions";
import { setupFrom, type WordParams } from "../internal/setup";
import { AnyArt, WideArt, isWide } from "../internal/WordArt";
import { tWords } from "../internal/i18n";
import { words as text } from "../internal/say";

/** Listen, look, and tap the right picture, letter or word. */
export const TapWord: React.FC<ActivityProps<WordParams>> = ({ params, level, koda, onComplete, lesson }) => {
  const { setup, ...round } = setupFrom(params, lesson);
  const build = useCallback((index: number, pace?: Pace) => tapQuestion(setup, index, pace), [params]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <TapRound {...round} koda={koda} level={level} lesson={lesson} onComplete={onComplete} build={build} text={text}
      title={tWords("tap.title")} yes={tWords("tap.yes")} Art={AnyArt} WideArt={WideArt} isWide={isWide} />
  );
};
