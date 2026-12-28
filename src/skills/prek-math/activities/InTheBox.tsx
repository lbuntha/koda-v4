import React, { useCallback, useEffect, useState } from "react";
import type { ActivityProps } from "../../types";
import { TOGETHER_RING, type Pace } from "../../kit";
import { DragPiece, EarlyRoundView, useEarlyRound } from "../../kit/early";
import { WAYS, placeQuestion, type PlaceQuestion, type Thing, type Way } from "../internal/questions";
import { setupFrom, type EarlyParams } from "../internal/setup";
import { BoxArt, ThingArt } from "../internal/ThingArt";
import { tPre } from "../internal/i18n";

const sentence = (q: PlaceQuestion) => tPre(`place.${q.way}`, { thing: tPre(`things.${q.target}`) });

/** Put the thing Koda names into the box, or take it out. */
export const InTheBox: React.FC<ActivityProps<EarlyParams>> = ({ params, level, koda, onComplete, lesson }) => {
  const { setup, total, practising, words } = setupFrom(params, lesson);
  const [firstWay] = useState<Way>(() => WAYS[Math.floor(Math.random() * 2)]);
  const early = useEarlyRound<PlaceQuestion>({
    koda, level, totalQuestions: total, practising, onComplete, words, sentence,
    build: useCallback((index: number, pace?: Pace) => placeQuestion({ ...setup, firstWay }, index, pace), [params, firstWay]), // eslint-disable-line react-hooks/exhaustive-deps
  });
  const { question, demo, helping, shaking, live } = early;
  const [picked, setPicked] = useState<Thing | null>(null);
  const [moved, setMoved] = useState(false);
  useEffect(() => { setPicked(null); setMoved(false); }, [question.id]);

  const start: Way = question.way === "in" ? "out" : "in";
  const whereIs = (id: Thing): Way => (id === question.target && (moved || demo === "done") ? question.way : start);

  const drop = (id: Thing, place: Way) => {
    if (!live) return;
    early.touch();
    setPicked(null);
    // Not moved anywhere: a wobbly tap. Pick it up, ready for a tap on the place.
    if (place === start) return setPicked(id);
    if (id !== question.target) return early.wrong(id, id);
    setMoved(true);
    early.right(id, tPre(`place.yes.${question.way}`));
  };

  const size = question.things.length > 3 ? 74 : 96;
  const things = (place: Way) => question.things.filter((id) => whereIs(id) === place).map((id) => (
    <DragPiece key={`${question.id}-${id}`} name={id} flight={`${question.id}-${id}`} label={tPre(`things.${id}`)} disabled={!live}
      carried={demo === "move" && id === question.target}
      picked={picked === id} glowing={helping && id === question.target} wiggling={shaking === id}
      onTouch={early.touch} onDrop={(to) => drop(id, to as Way)}
      onPick={() => { early.touch(); setPicked(picked === id ? null : id); }}
      className="p-0.5">
      <ThingArt id={id} size={size} />
    </DragPiece>
  ));

  const spot = (place: Way) => ({
    "data-drop": place,
    "data-early": place,
    onClick: () => { if (picked) drop(picked, place); },
  });
  const waiting = (place: Way) => (picked && place !== start) || (helping && place === question.way);

  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle={tPre("place.title")} early={early} totalQuestions={total}
      prompt={sentence(question)} watching={words.watch} move={{ from: question.target, to: question.way, flight: `${question.id}-${question.target}`, carry: <ThingArt id={question.target} size={size} /> }}>
      <div className="mx-auto flex w-full max-w-md flex-col gap-[clamp(0.75rem,2.5dvh,1.5rem)] py-2">
        {/* The box: things stand in it, between its back and its front. */}
        <div {...spot("in")} className={`relative aspect-[720/344] w-full rounded-3xl ${waiting("in") ? TOGETHER_RING : ""}`}>
          <BoxArt half="back" />
          <div className="absolute inset-x-4 bottom-[20%] flex items-end justify-center gap-1">{things("in")}</div>
          <BoxArt half="front" className="z-20" />
          {picked && start === "out" && <button type="button" className="absolute inset-0 z-30 rounded-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600" aria-label={tPre("place.box")} />}
        </div>
        {/* The mat outside it. */}
        <div {...spot("out")} className={`relative flex min-h-[clamp(7rem,18dvh,9rem)] items-center justify-center gap-2 rounded-[2rem] border-4 border-dashed bg-emerald-50 p-3 dark:bg-emerald-950/40 ${waiting("out") ? "border-violet-600" : "border-emerald-300 dark:border-emerald-800"}`}>
          {things("out")}
          {picked && start === "in" && <button type="button" className="absolute inset-0 z-30 rounded-[2rem] focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600" aria-label={tPre("place.mat")} />}
        </div>
      </div>
    </EarlyRoundView>
  );
};
