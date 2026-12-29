import React, { useCallback } from "react";
import type { ActivityProps } from "../../types";
import { isPractice, type Pace } from "../../kit";
import { useT } from "../../../lib/i18n";
import { ArtView, said } from "../boards/art";
import { exampleOf, givenAs, judge, startOf, type Made } from "../internal/answers";
import { questionFor } from "../internal/ask";
import { demoOf } from "../internal/demos";
import { tx } from "../internal/i18n";
import { nameOf, setupOf, type Params, type Question } from "../internal/question";
import { ReplyBoard } from "../replies";
import { GuidedView, useGuided } from "./useGuided";

/** Every Grade 1 question outside Tens and Ones: a picture above, and one of nine ways to answer. */
export const Board: React.FC<ActivityProps<Params>> = ({ params, level, koda, onComplete, lesson }) => {
  useT();
  const setup = setupOf(params);
  const guided = useGuided<Question, Made>({
    koda, level, onComplete, total: setup.questionsPerRound ?? 3, practising: isPractice(setup) || Boolean(lesson?.practice),
    build: useCallback((index: number, pace?: Pace) => questionFor(params, index, pace), [params]),
    demonstration: () => demoOf(setup.mode ?? "recount"),
    start: (q) => startOf(q.reply),
    example: (q, finished) => exampleOf(q)[finished ? "after" : "before"],
    say: (q) => said(q.spoken ?? q.ask),
    how: (q) => tx(`how.${q.mode}`),
  });
  const { question, work, live, early } = guided;
  const { mode, reply, art, ask, spoken } = question;

  const done = (given: string) => guided.right(given, tx(`praise.${mode}`));
  const check = () => {
    if (!live) return;
    early.touch();
    const verdict = judge(reply, work), given = givenAs(reply, work);
    if (verdict === "right") done(given);
    else if (verdict === "half") guided.turn({ ...work, list: [], first: work.list }, tx("ask.again"));
    else if (verdict === "same") guided.remind(tx("tip.same-way"));
    else guided.wrong("check", given, tx(`tip.${mode}`));
  };
  const choose = (index: number) => {
    if (!live || reply.type !== "choose") return;
    early.touch();
    const given = nameOf(reply.options[index]);
    if (index === reply.right) done(given);
    else guided.wrong(`choice-${index}`, given, tx(`tip.${mode}`));
  };

  // A number to hear is written down only where there is no sound.
  const silent = spoken && !koda.config.isEnabled("audio_speech", true);
  const prompt = work.first && !early.demo ? tx("ask.again") : said(silent ? spoken : ask);
  return (
    <GuidedView guided={guided} lesson={lesson} compact prompt={prompt} spoken={spoken && said(spoken)} tap={exampleOf(question).tap}>
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        {art && <div data-early="board" className="flex w-full items-center justify-center rounded-3xl border-2 border-sky-200 bg-sky-50 p-3 dark:border-sky-800 dark:bg-sky-950/40"><ArtView art={art} /></div>}
        <ReplyBoard reply={reply} made={work} live={live} shaking={early.shaking} solved={guided.solved} check={check} choose={choose}
          move={(change, tip) => guided.move(change, tip && said(tip))} />
      </div>
    </GuidedView>
  );
};
