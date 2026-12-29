import React, { useCallback } from "react";
import type { ActivityProps } from "../../types";
import type { Pace } from "../../kit";
import { SortRound } from "../../kit/early";
import { sortQuestion } from "../internal/questions";
import { setupFrom, type WordParams } from "../internal/setup";
import { AnyArt, BinArt } from "../internal/WordArt";
import { tWords } from "../internal/i18n";
import { words as text } from "../internal/say";

const boxName = (name: string) => tWords("sort.box", { name });
/** One picture at a time: drag it to the box where it belongs. */
export const SortWord: React.FC<ActivityProps<WordParams>> = ({ params, level, koda, onComplete, lesson }) => {
  const { setup, ...round } = setupFrom(params, lesson);
  const build = useCallback((index: number, pace?: Pace) => sortQuestion(setup, index, pace), [params]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <SortRound {...round} koda={koda} level={level} lesson={lesson} onComplete={onComplete} build={build} text={text}
      title={tWords("sort.title")} yes={tWords("sort.yes")} Art={AnyArt} BinArt={BinArt} boxName={boxName} />
  );
};
