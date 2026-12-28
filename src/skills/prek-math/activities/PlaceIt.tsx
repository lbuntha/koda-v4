import React, { useCallback, useEffect, useState } from "react";
import type { ActivityProps } from "../../types";
import { TOGETHER_RING, type Pace } from "../../kit";
import { DragPiece, EarlyRoundView, useEarlyRound } from "../../kit/early";
import { SETS, placeQuestion, type PlaceQuestion, type Thing } from "../internal/questions";
import { setupFrom, type EarlyParams } from "../internal/setup";
import { BoxArt, FurnitureArt, ThingArt } from "../internal/ThingArt";
import { tPre } from "../internal/i18n";
import { words as wordsOf } from "../internal/say";

const sentence = (q: PlaceQuestion) => wordsOf(q.line);

/** Put the thing Koda names where Koda says. */
export const PlaceIt: React.FC<ActivityProps<EarlyParams>> = ({ params, level, koda, onComplete, lesson }) => {
  const { setup, total, practising, words } = setupFrom(params, lesson);
  const [first] = useState<0 | 1>(() => (Math.random() < 0.5 ? 0 : 1));
  const early = useEarlyRound<PlaceQuestion>({
    koda, level, totalQuestions: total, practising, onComplete, words, sentence,
    build: useCallback((index: number, pace?: Pace) => placeQuestion({ ...setup, first }, index, pace), [params, first]), // eslint-disable-line react-hooks/exhaustive-deps
  });
  const { question, demo, helping, shaking, live } = early;
  const { set, start } = question;
  const [picked, setPicked] = useState<Thing | null>(null);
  const [moved, setMoved] = useState(false);
  useEffect(() => { setPicked(null); setMoved(false); }, [question.id]);

  const whereIs = (id: Thing) => (id === question.target && (moved || demo === "done") ? question.place : start);

  const drop = (id: Thing, place: string) => {
    if (!live) return;
    early.touch();
    // Not moved anywhere: a wobbly tap. Pick it up, ready for a tap on the place.
    if (place === start) return setPicked(id);
    setPicked(null);
    if (id !== question.target || place !== question.place) return early.wrong(id, `${id}:${place}`);
    setMoved(true);
    early.right(id, tPre("place.yes"));
  };

  const size = set === "box" ? (question.things.length > 3 ? 74 : 96) : 68;
  const things = (place: string) => question.things.filter((id) => whereIs(id) === place).map((id) => (
    <DragPiece key={`${question.id}-${id}`} name={id} flight={`${question.id}-${id}`} label={tPre(`things.${id}`)} disabled={!live}
      carried={demo === "move" && id === question.target}
      picked={picked === id} glowing={helping && id === question.target} wiggling={shaking === id}
      onTouch={early.touch} onDrop={(to) => drop(id, to)}
      onPick={() => { early.touch(); setPicked(picked === id ? null : id); }}
      className="p-0.5">
      <ThingArt id={id} size={size} />
    </DragPiece>
  ));

  const ring = (place: string) => ((picked && place !== start) || (helping && place === question.place) ? TOGETHER_RING : "");
  /** A place to put things. With one picked up, all of it is a button. */
  const spot = (place: string, className: string, children?: React.ReactNode) => (
    <div key={place} data-drop={place} data-early={set === "beside" && place !== start ? undefined : place} className={`rounded-3xl ${ring(place)} ${className}`}>
      {children}
      {things(place)}
      {picked && place !== start && (
        <button type="button" onClick={() => drop(picked, place)} aria-label={tPre(`place.name.${place}`)}
          className="absolute inset-0 z-30 rounded-3xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600" />
      )}
    </div>
  );
  const [one, two] = SETS[set].places;

  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle={tPre("place.title")} early={early} totalQuestions={total}
      prompt={sentence(question)} watching={words.watch} move={{ from: question.target, to: question.place, flight: `${question.id}-${question.target}`, carry: <ThingArt id={question.target} size={size} /> }}>
      <div className="mx-auto flex w-full max-w-md flex-col gap-[clamp(0.75rem,2.5dvh,1.5rem)] py-2">
        {set === "box" && (
          // Things stand in the box, between its back and its front.
          <div className="relative aspect-[720/344] w-full">
            <BoxArt half="back" />
            {spot("in", "absolute inset-0 flex items-end justify-center gap-1 px-4 pb-[10%]")}
            <BoxArt half="front" className="z-20" />
          </div>
        )}
        {set === "table" && (
          <div className="relative mx-auto aspect-[4/3] h-[clamp(12rem,34dvh,16rem)]">
            <FurnitureArt name="table" className="inset-x-0 bottom-0 mx-auto h-[62%]" />
            {spot(one, "absolute inset-x-[6%] top-0 flex h-[45%] items-end justify-center")}
            {spot(two, "absolute inset-x-[18%] bottom-0 flex h-[46%] items-end justify-center")}
          </div>
        )}
        {set === "shelf" && (
          <div className="relative mx-auto aspect-[560/590] h-[clamp(12rem,34dvh,16rem)]">
            <FurnitureArt name="shelf" className="inset-0 h-full w-full" />
            {spot(one, "absolute inset-x-[5%] top-[6%] flex h-[42%] items-end justify-center")}
            {spot(two, "absolute inset-x-[5%] bottom-[6%] flex h-[42%] items-end justify-center")}
          </div>
        )}
        {set === "beside" && (
          <div className="grid grid-cols-2 gap-3">
            {[one, two].map((pet) => spot(pet, "relative flex h-[clamp(7rem,18dvh,10rem)] items-end justify-between border-4 border-line bg-surface p-2",
              <span role="img" aria-label={tPre(`things.${pet}`)} className="w-[54%]"><ThingArt id={pet as Thing} size="100%" />
                {/* The free space at its side: where the hand goes, so it never covers the pet. */}
                <span data-early={pet} className="absolute bottom-2 right-2 h-[68px] w-[68px]" /></span>))}
          </div>
        )}
        {/* The mat: where things wait, and where they go when taken out. */}
        {spot(set === "box" ? "out" : start, "relative flex min-h-[clamp(6rem,17dvh,9rem)] items-center justify-center gap-2 border-4 border-dashed border-emerald-300 bg-emerald-50 p-2 dark:border-emerald-800 dark:bg-emerald-950/40")}
      </div>
    </EarlyRoundView>
  );
};
