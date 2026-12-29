import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import { SPRING } from "../../motion";
import { playChrome } from "../../round/answerSound";
import { EarlyRoundView } from "../EarlyRoundView";
import { useEarlyRound } from "../useEarlyRound";
import { SquarePicture } from "../Picture";
import type { MakeQuestion } from "./questions";
import type { ArtBoardProps } from "./board";
import { DoneBar } from "./pieces";


/** Choose the eyes, the nose, the mouth… A funny face, and no wrong ones. */
export const MakeBoard: React.FC<ArtBoardProps<MakeQuestion>> = ({ koda, level, lesson, onComplete, total, practising, words, build, text, t, title, yes }) => {
  const sentence = (q: MakeQuestion) => text(q.line);
  const stepLine = (id: string) => t(`choose.${id}`);
  const early = useEarlyRound<MakeQuestion>({
    koda, level, totalQuestions: total, practising, onComplete, words, sentence, build,
  });
  const { question, demo, live } = early;
  const [mine, setMine] = useState<string[]>([]);
  useEffect(() => setMine([]), [question.id]);
  const chosen = demo === "done" ? [question.steps[0].options[0]] : mine;
  const step = question.steps[chosen.length];

  const choose = (name: string) => {
    if (!live) return;
    early.touch();
    const now = [...mine, name];
    setMine(now);
    playChrome(koda, "clink");
    const after = question.steps[now.length];
    void early.say(after ? stepLine(after.id) : t("ready"));
  };
  return (
    <EarlyRoundView koda={koda} lesson={lesson} fallbackTitle={title} early={early} totalQuestions={total}
      prompt={mine.length === 0 ? sentence(question) : step ? stepLine(step.id) : t("ready")} watching={words.watch} move={{ from: step ? "option-0" : "done" }}>
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3 pt-6">
        <div className="relative h-[clamp(11rem,28dvh,18rem)] w-[clamp(11rem,28dvh,18rem)]">
          <SquarePicture name={question.base} size="100%" />
          {chosen.flatMap((name, i) => question.steps[i].at.map((s, k) => (
            <motion.span key={`${question.id}-${i}-${k}`} initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING.enter} className="absolute"
              style={{ left: `${s.x - s.size / 2}%`, top: `${s.y - s.size / 2}%`, width: `${s.size}%` }}><SquarePicture name={name} size="100%" /></motion.span>
          )))}
        </div>
        <div className="grid min-h-20 w-full grid-cols-3 gap-3">
          {step?.options.map((name, i) => (
            <button key={`${question.id}-${step.id}-${name}`} type="button" data-early={`option-${i}`} aria-label={t(`things.${name}`)} disabled={!live} onClick={() => choose(name)}
              className="grid h-20 touch-manipulation place-items-center rounded-3xl border-4 border-line bg-surface focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600"><SquarePicture name={name} size={64} /></button>
          ))}
        </div>
        <DoneBar t={t} canUndo={live && mine.length > 0} canFinish={live && !step} onUndo={() => { early.touch(); setMine(mine.slice(0, -1)); }} onDone={() => early.right("made", yes)} />
      </div>
    </EarlyRoundView>
  );
};
