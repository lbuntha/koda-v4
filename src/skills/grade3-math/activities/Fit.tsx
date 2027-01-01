import React, { useCallback } from "react";
import { Eye, Minus, Plus } from "lucide-react";
import type { ActivityProps } from "../../types";
import { isPractice, type Pace } from "../../kit";
import { CheckButton, GuidedView, Keypad, Press, QUIET, useGuided } from "../../kit/early";
import { useT } from "../../../lib/i18n";
import { Answer, oneBox } from "../board/Answer";
import { Facts } from "../board/Facts";
import { Holders } from "../board/Holders";
import { tx } from "../internal/i18n";
import { askKey, demoOf, lessonOf, questionFor, setupOf, type Params, type Question } from "../internal/question";
import { demoTap, exampleOf, isRight, put, ready, rubOut, startOf, takeBack, tipFor, type, walkOf, type Work } from "../internal/work";

/** Fill holders until nothing more fits, then say what the numbers mean. */
export const Fit: React.FC<ActivityProps<Params>> = ({ params, level, koda, onComplete, lesson }) => {
  useT();
  const setup = setupOf(params), practising = isPractice(setup) || Boolean(lesson?.practice);
  const say = (q: Question) => tx(q.demo ? `teach.${q.mode}` : askKey(q));
  const guided = useGuided<Question, Work>({
    koda, level, onComplete, total: setup.questionsPerRound ?? 5, practising,
    words: { watch: tx("watch"), yourTurn: tx("yourTurn") },
    build: useCallback((index: number, pace?: Pace) => questionFor(params, index, pace), [params]),
    demonstration: () => demoOf(setup.mode ?? "m09-01"),
    walk: walkOf, start: startOf, example: exampleOf, say,
    how: (q) => tx(`how.${lessonOf(q.mode)}`),
  });
  const { question: q, live, early, solved, work, move } = guided, each = q.kind === "each";

  const check = () => {
    if (!live) return;
    early.touch();
    const given = work.boxes.join(", ");
    if (isRight(q, work)) return guided.right(given, tx(`praise.${lessonOf(q.mode)}`));
    const tip = tipFor(q, work);
    guided.wrong("check", given, tx(tip === "waiting" || tip === "onlyFull" ? `nudge.${tip}.${q.place}` : tip ? `nudge.${tip}` : `how.${lessonOf(q.mode)}`));
  };
  const answer = <Answer question={q} work={work} live={live} solved={solved} goTo={(at) => move((now) => ({ ...now, at }))} />;
  return (
    <GuidedView guided={guided} lesson={lesson} title="Math Builders" helpLabel={tx("help")} compact prompt={say(q)} tap={demoTap(q)}>
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-2">
        <Facts question={q} />
        {work.open ? (
          <>
            <Holders question={q} work={work} solved={solved} />
            {!solved && (
              <div className="flex w-full gap-2">
                <Press name="take-back" label={tx("takeBack")} onClick={() => move((now) => takeBack(q, now))} disabled={!live || !(each ? work.out[0] : work.out.length)} className={`grid w-14 shrink-0 place-items-center ${QUIET}`}><Minus size={24} strokeWidth={3} aria-hidden="true" /></Press>
                <Press name="put" onClick={() => move((now) => put(q, now))} disabled={!live} className="flex flex-1 items-center justify-center gap-2 bg-violet-700 px-4 text-lg font-bold text-white disabled:opacity-40"><Plus size={22} strokeWidth={3} aria-hidden="true" />{tx(each ? `dealOne.${q.place}` : `fillOne.${q.place}`)}</Press>
              </div>
            )}
          </>
        ) : !solved && (
          <Press name="open" onClick={() => move((now) => ({ ...now, open: true }))} disabled={!live} className={`flex items-center justify-center gap-2 px-4 text-base font-bold ${QUIET}`}><Eye size={20} aria-hidden="true" />{tx(`show.${q.place}`)}</Press>
        )}
        {!oneBox(q) && answer}
        <div className="flex w-full flex-col gap-2">
          <Keypad live={live} rubOut={tx("rubOut")} onDigit={(d) => move((now) => type(now, d))} onRubOut={() => move(rubOut)} />
          <div className="flex items-center gap-3">
            {oneBox(q) && answer}
            <CheckButton label={tx("check")} onClick={check} disabled={!live || !ready(work)} shaking={early.shaking} />
          </div>
        </div>
      </div>
    </GuidedView>
  );
};
