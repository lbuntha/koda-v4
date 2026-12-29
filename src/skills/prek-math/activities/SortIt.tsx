import React, { useCallback } from "react";
import type { ActivityProps } from "../../types";
import type { Pace } from "../../kit";
import { SortRound } from "../../kit/early";
import { sortQuestion, type Bin } from "../internal/questions";
import { setupFrom, type EarlyParams } from "../internal/setup";
import { AnyArt, BinArt } from "../internal/ThingArt";
import { tPre } from "../internal/i18n";
import { words as text } from "../internal/say";

const boxName = (name: string) => tPre("sort.box", { name });
const landing = ({ kind }: Bin["look"]) => (kind === "stack" ? "absolute inset-x-0 top-[4%] flex justify-center" : kind === "shadow" ? "absolute inset-0 grid place-items-center" : undefined);

/** One piece at a time: drag it to the box where it belongs. */
export const SortIt: React.FC<ActivityProps<EarlyParams>> = ({ params, level, koda, onComplete, lesson }) => {
  const { setup, ...round } = setupFrom(params, lesson);
  const build = useCallback((index: number, pace?: Pace) => sortQuestion(setup, index, pace), [params]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <SortRound {...round} koda={koda} level={level} lesson={lesson} onComplete={onComplete} build={build} text={text}
      title={tPre("sort.title")} yes={tPre("sort.yes")} Art={AnyArt} BinArt={BinArt} boxName={boxName} landing={landing} />
  );
};
