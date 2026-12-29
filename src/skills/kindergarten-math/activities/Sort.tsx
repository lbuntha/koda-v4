import React, { useCallback } from "react";
import type { ActivityProps } from "../../types";
import type { Pace } from "../../kit";
import { SortRound } from "../../kit/early";
import { Picture } from "../../kit/early/Picture";
import { Tile } from "../boards";
import { Numeral } from "../boards/parts";
import { textOf, words } from "../internal/say";
import { roundOf, type Params } from "../internal/setup";
import { sortQuestion, type Look } from "../internal/sortQuestions";

/** A box that says with a picture what goes in it. */
const BinArt: React.FC<{ look: Look }> = ({ look }) => (
  <span className="absolute inset-0 overflow-hidden rounded-3xl border-4 border-line bg-surface">
    {look.kind === "slope" && <>
      <span className="absolute inset-x-0 top-[16%] h-[38%] bg-violet-500 [clip-path:polygon(0_0,100%_100%,0_100%)]" />
      <Picture name="sphere-red" className="absolute left-[34%] top-[5%] size-[26%]" />
    </>}
    {look.kind === "floor" && <>
      <span className="absolute inset-x-0 top-[44%] h-[10%] bg-violet-500" />
      <Picture name="cube-blue" className="absolute left-[34%] top-[13%] size-[32%]" />
    </>}
    {look.kind === "column" && <span className="absolute inset-x-0 bottom-[3%] mx-auto grid h-[21%] w-1/2 place-items-center rounded-full bg-indigo-950"><Picture name={look.thing} className="size-[18px] object-contain" /></span>}
    {look.kind === "place" && <span className="absolute inset-x-0 top-[4%] grid place-items-center"><Numeral value={String(look.n)} size={36} /></span>}
  </span>
);
/** Graph pictures pile up from the bottom, one above the other. */
const landing = (look: Look) => (look.kind === "column" ? "absolute inset-x-1 bottom-[27%] flex flex-col-reverse items-center border-b-2 border-ink" : undefined);
const boxName = (name: string) => words.box.replace("{name}", name);

/** One thing at a time: put it where it belongs. */
export const Sort: React.FC<ActivityProps<Params>> = ({ params, lesson, koda, level, onComplete }) => {
  const build = useCallback((index: number, pace?: Pace) => sortQuestion(params, index, pace), [params]);
  return (
    <SortRound koda={koda} level={level} lesson={lesson} onComplete={onComplete} title="Kindergarten Math"
      {...roundOf(params, lesson)} yes={words.sorted} build={build} text={textOf} Art={Tile} BinArt={BinArt} boxName={boxName} landing={landing} />
  );
};
