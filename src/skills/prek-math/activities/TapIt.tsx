import React, { useCallback } from "react";
import type { ActivityProps } from "../../types";
import type { Pace } from "../../kit";
import { TapRound } from "../../kit/early";
import { tapQuestion } from "../internal/questions";
import { setupFrom, type EarlyParams } from "../internal/setup";
import { AnyArt, WideArt, isWide } from "../internal/ThingArt";
import { tPre } from "../internal/i18n";
import { words as text } from "../internal/say";

/** Listen, look, and tap the right picture, or every right picture. */
export const TapIt: React.FC<ActivityProps<EarlyParams>> = ({ params, level, koda, onComplete, lesson }) => {
  const { setup, ...round } = setupFrom(params, lesson);
  const build = useCallback((index: number, pace?: Pace) => tapQuestion(setup, index, pace), [params]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <TapRound {...round} koda={koda} level={level} lesson={lesson} onComplete={onComplete} build={build} text={text}
      title={tPre("tap.title")} yes={tPre("tap.yes")} Art={AnyArt} WideArt={WideArt} isWide={isWide} />
  );
};
