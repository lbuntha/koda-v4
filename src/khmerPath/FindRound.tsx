/**
 * "Hear and find": a short round of tapping the right Khmer letter — after
 * hearing it, seeing a picture of a word that starts with it, or seeing it among
 * look-alikes. Used for one letter's second step and for a group's check stop.
 *
 * Same feel as a skill round: one question at a time, a wrong tap crosses that
 * letter out and leaves the rest, the verdict is Koda's answer flash, and the
 * round is scored by the app's own rule (stars and XP).
 */

import { glyph } from "./letters";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Volume2, X } from "lucide-react";
import { UIAnswerFlash, UIButton, UIProgressBar, UIXpReward } from "../components/ui";
import { themeSystem } from "../lib/themeSystem";
import { useT } from "../lib/i18n";
import { sayLetter, sayText, usePathCourse } from "./pathCourse";
import { WordPicture } from "../puzzles/ui/WordPicture";
import { scoreRound } from "../skills/kit/round/scoreRound";
import type { FindQuestion } from "./find";
import { pictureId } from "./content";
import { KhmerPathRecorder, type RoundKind } from "./learning";
import { Missed } from "./missed";

interface Props {
  questions: readonly FindQuestion[];
  /** "Hear and find" for a letter, or the check stop's title. */
  title: string;
  /** How the round is logged: a letter's find step, or a group's check, and its stop id. */
  log: { kind: RoundKind; stopId: string };
  onBack(): void;
  /** The round is over: its XP (already scored) and how many were right first time. */
  onFinish(result: { xp: number; correctFirstTry: number; total: number }): void;
}

const EYEBROW = "text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300";

export const FindRound: React.FC<Props> = ({ questions, title, log, onBack, onFinish }) => {
  const { t } = useT();
  const pc = usePathCourse();
  const [index, setIndex] = useState(0);
  const [tried, setTried] = useState<ReadonlySet<string>>(new Set());
  const [verdict, setVerdict] = useState<"correct" | "tryAgain" | null>(null);
  const [firstTry, setFirstTry] = useState(0);
  const [done, setDone] = useState<{ xp: number; correctFirstTry: number; total: number } | null>(null);
  const q = questions[index];
  // A Studio preview logs nothing.
  const recorder = useRef<KhmerPathRecorder | null>(null);
  if (pc.logs) recorder.current ??= new KhmerPathRecorder(log.kind, log.stopId, pc.id);

  // The question on screen goes in the learning log (once, however often it renders).
  useEffect(() => {
    if (q && !done) recorder.current?.present(index, { taskKind: `khmer_${q.kind}`, prompt: q.kind, expected: q.answer.letter, itemCount: q.choices.length });
  }, [index, q, done]);

  const prompt = useMemo(() => {
    if (!q) return () => {};
    if (q.kind === "hear") return () => void sayLetter(pc, q.answer.letter);
    if (q.kind === "picture" && q.answer.word) return () => void sayText(pc, q.answer.word!.km, q.answer.word!.audio);
    return () => {};
  }, [q, pc]);

  // Each new question says itself (a hear question is nothing without it).
  useEffect(() => {
    if (q && (q.kind === "hear" || q.kind === "picture")) prompt();
  }, [q, prompt]);

  if (done) {
    return (
      <div className="mx-auto max-w-xl space-y-5 pb-10 pt-6">
        <UIXpReward xp={done.xp} title={t("khmerPath.find.finished")} message={t("khmerPath.find.score", { n: String(done.correctFirstTry), total: String(done.total) })} format={(n) => `+${n} XP`} />
        <UIButton fullWidth size="lg" onClick={() => onFinish(done)}>
          {t("khmerPath.find.continue")}
        </UIButton>
      </div>
    );
  }
  if (!q) return null;

  const pick = (id: string) => {
    if (verdict || tried.has(id)) return;
    recorder.current?.tapped(index, q.choices.find((c) => c.id === id)?.letter ?? id, id === q.answer.id);
    // A letter missed first is brought back in a later check; found first time, it is not.
    if (pc.logs && tried.size === 0) {
      if (id === q.answer.id) Missed.clear(pc.id, q.answer.id);
      else Missed.mark(pc.id, q.answer.id);
    }
    if (id === q.answer.id) {
      if (tried.size === 0) setFirstTry((n) => n + 1);
      setVerdict("correct");
    } else {
      setTried(new Set([...tried, id]));
      setVerdict("tryAgain");
    }
  };

  const next = () => {
    if (verdict === "tryAgain") {
      setVerdict(null);
      // "Listen again": a hear question says the letter once more.
      if (q.kind === "hear") prompt();
      return;
    }
    if (index + 1 >= questions.length) {
      const score = scoreRound({ correctFirstTry: firstTry, total: questions.length });
      recorder.current?.complete(score.stars, score.xp);
      setDone({ xp: score.xp, correctFirstTry: firstTry, total: questions.length });
      return;
    }
    setVerdict(null);
    setTried(new Set());
    setIndex(index + 1);
  };

  return (
    <div className="mx-auto max-w-xl space-y-5 pb-10">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            recorder.current?.abandon();
            onBack();
          }}
          aria-label={t("khmerPath.back")} className={themeSystem.button("ghost", "icon")}>
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </button>
        <p className={EYEBROW}>{title}</p>
        <span className="ml-auto font-mono text-sm font-black text-muted tabular-nums">
          {index + 1}/{questions.length}
        </span>
      </div>
      <UIProgressBar value={index} max={questions.length} label={title} />

      <section className={`${themeSystem.card("default")} grid place-items-center gap-3 px-4 py-6 text-center`}>
        <p className="text-lg font-black text-ink">{t(`khmerPath.find.ask.${q.kind}`)}</p>
        {q.kind === "hear" ? (
          <button
            type="button"
            onClick={prompt}
            aria-label={t("khmerPath.find.hearAgain")}
            className="grid h-24 w-24 place-items-center rounded-full bg-indigo-600 text-white shadow-lg transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300"
          >
            <Volume2 className="h-10 w-10" aria-hidden />
          </button>
        ) : q.kind === "picture" && q.answer.word?.picture ? (
          <button type="button" onClick={prompt} aria-label={t("khmerPath.find.hearWord")} className="rounded-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300">
            <WordPicture id={pictureId(q.answer.word.picture)} label={q.answer.word.en} size={120} />
          </button>
        ) : (
          <span lang={pc.language} dir={pc.dir} data-testid="find-shown" className="text-[6rem] font-bold leading-none text-ink">
            {glyph(q.answer.letter)}
          </span>
        )}
      </section>

      <div role="group" aria-label={t("khmerPath.find.choose")} className={`grid gap-3 ${q.choices.length > 3 ? "grid-cols-4" : "grid-cols-3"}`}>
        {q.choices.map((c) => {
          const wrong = tried.has(c.id);
          const right = verdict === "correct" && c.id === q.answer.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => pick(c.id)}
              disabled={wrong}
              aria-label={glyph(c.letter)}
              className={`relative grid aspect-square place-items-center rounded-3xl border-2 text-5xl font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300 ${
                right
                  ? "border-emerald-400 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                  : wrong
                    ? "border-line bg-surface text-muted opacity-50"
                    : "border-line bg-surface text-ink hover:border-indigo-300"
              }`}
            >
              <span lang={pc.language} dir={pc.dir}>{glyph(c.letter)}</span>
              {wrong ? <X aria-hidden className="absolute right-2 top-2 h-5 w-5 text-rose-500" /> : null}
              {right ? <Check aria-hidden className="absolute right-2 top-2 h-5 w-5 text-emerald-600" /> : null}
            </button>
          );
        })}
      </div>

      {verdict ? (
        <UIAnswerFlash
          tone={verdict}
          title={t(verdict === "correct" ? "khmerPath.find.right" : "khmerPath.find.notYet")}
          message={verdict === "correct" ? undefined : t("khmerPath.find.tryAgainText")}
          actionLabel={t(verdict === "correct" ? "khmerPath.find.next" : "khmerPath.find.tryAgain")}
          onAction={next}
        />
      ) : null}
    </div>
  );
};
