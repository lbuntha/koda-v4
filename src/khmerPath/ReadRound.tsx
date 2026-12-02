/**
 * "Read": a stop's reading, after the child can find and write its letter.
 *
 * Sounds to tap and hear, words to read (choosing the picture when there is
 * one), a check's sentences to read and answer, and words to build from tiles.
 * Same feel as the find round: one thing at a time, a wrong answer crossed out
 * and tried again, Koda's answer flash, and the app's own stars and XP.
 */

import { helpOf } from "./items";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Volume2, X } from "lucide-react";
import { UIAnswerFlash, UIButton, UIProgressBar, UIXpReward } from "../components/ui";
import { themeSystem } from "../lib/themeSystem";
import { useT } from "../lib/i18n";
import { sayText, usePathCourse } from "./pathCourse";
import { WordPicture } from "../puzzles/ui/WordPicture";
import { scoreRound } from "../skills/kit/round/scoreRound";
import { pictureId } from "./content";
import { KhmerPathRecorder } from "./learning";
import { isScored, type ReadStep } from "./read";

interface Props {
  steps: readonly ReadStep[];
  title: string;
  stopId: string;
  onBack(): void;
  onFinish(result: { xp: number; correctFirstTry: number; total: number }): void;
}

const EYEBROW = "text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300";
const BIG_KM = "text-6xl font-bold leading-tight text-ink";

const expectedOf = (s: ReadStep): string =>
  s.kind === "picture" ? s.word.picture ?? "" : s.kind === "build" ? s.word.text : s.kind === "sentence" ? s.sentence.answer : "";

const HearButton: React.FC<{ text: string; clip?: string | null; label: string; big?: boolean }> = ({ text, clip, label, big }) => {
  const pc = usePathCourse();
  return (
  <button
    type="button"
    onClick={() => void sayText(pc, text, clip)}
    aria-label={label}
    className={`grid shrink-0 place-items-center rounded-full bg-indigo-600 text-white shadow transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300 ${big ? "h-16 w-16" : "h-12 w-12"}`}
  >
    <Volume2 className={big ? "h-8 w-8" : "h-6 w-6"} aria-hidden />
  </button>
  );
};

export const ReadRound: React.FC<Props> = ({ steps, title, stopId, onBack, onFinish }) => {
  const { t } = useT();
  const pc = usePathCourse();
  /** The help a reading round shows (the learner's, else the course's first). */
  const help = (thing: Parameters<typeof helpOf>[0]) => (pc.readHelp ? helpOf(thing, pc.readHelp) : { meaning: "", sayAs: "", hint: "" });
  const [index, setIndex] = useState(0);
  const [tried, setTried] = useState<ReadonlySet<string>>(new Set());
  const [verdict, setVerdict] = useState<"correct" | "tryAgain" | null>(null);
  const [heard, setHeard] = useState<ReadonlySet<string>>(new Set());
  const [built, setBuilt] = useState<number[]>([]);
  const [missTile, setMissTile] = useState<number | null>(null);
  const [firstTry, setFirstTry] = useState(0);
  const [done, setDone] = useState<{ xp: number; correctFirstTry: number; total: number } | null>(null);
  const recorder = useRef<KhmerPathRecorder | null>(null);
  if (pc.logs) recorder.current ??= new KhmerPathRecorder("read", stopId, pc.id);
  const step = steps[index];
  const scoredTotal = useMemo(() => steps.filter(isScored).length, [steps]);

  // A scored step goes in the learning log once it is on screen; a word or sentence says itself.
  useEffect(() => {
    if (!step || done) return;
    if (isScored(step)) recorder.current?.present(index, { taskKind: `khmer_read_${step.kind}`, prompt: step.kind === "sentence" ? step.sentence.text : step.kind, expected: expectedOf(step) });
    if (step.kind === "listen" || step.kind === "picture") void sayText(pc, step.word.text, step.word.audio);
  }, [index, step, done, pc]);

  if (done) {
    return (
      <div className="mx-auto max-w-xl space-y-5 pb-10 pt-6">
        <UIXpReward
          xp={done.xp}
          title={t("khmerPath.read.finished")}
          message={done.total ? t("khmerPath.find.score", { n: String(done.correctFirstTry), total: String(done.total) }) : undefined}
          format={(n) => `+${n} XP`}
        />
        <UIButton fullWidth size="lg" onClick={() => onFinish(done)}>
          {t("khmerPath.find.continue")}
        </UIButton>
      </div>
    );
  }
  if (!step) return null;

  const advance = () => {
    if (index + 1 >= steps.length) {
      const score = scoreRound({ correctFirstTry: scoredTotal ? firstTry : 1, total: Math.max(scoredTotal, 1) });
      recorder.current?.complete(score.stars, score.xp);
      setDone({ xp: score.xp, correctFirstTry: firstTry, total: scoredTotal });
      return;
    }
    setVerdict(null);
    setTried(new Set());
    setBuilt([]);
    setMissTile(null);
    setIndex(index + 1);
  };

  /** A choice tapped on a picture or sentence question. */
  const choose = (choice: string, right: string, label: string) => {
    if (verdict || tried.has(choice)) return;
    const ok = choice === right;
    recorder.current?.tapped(index, label, ok);
    if (ok) {
      if (tried.size === 0) setFirstTry((n) => n + 1);
      setVerdict("correct");
    } else {
      setTried(new Set([...tried, choice]));
      setVerdict("tryAgain");
    }
  };

  /** A tile tapped while building: the right next piece fills the next box. */
  const tapTile = (i: number) => {
    if (step.kind !== "build" || verdict || built.includes(i)) return;
    const want = step.word.tiles[built.length];
    if (step.tiles[i] !== want) {
      recorder.current?.tapped(index, step.tiles[i], false);
      setMissTile(i);
      setTried(new Set([...tried, "miss"]));
      return;
    }
    setMissTile(null);
    const next = [...built, i];
    setBuilt(next);
    if (next.length === step.word.tiles.length) {
      recorder.current?.tapped(index, step.word.text, true);
      if (!tried.has("miss")) setFirstTry((n) => n + 1);
      setVerdict("correct");
    }
  };

  const askKey = step.kind === "sentence" && !isScored(step) ? "listen" : step.kind;

  return (
    <div className="mx-auto max-w-xl space-y-5 pb-10">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            recorder.current?.abandon();
            onBack();
          }}
          aria-label={t("khmerPath.back")}
          className={themeSystem.button("ghost", "icon")}
        >
          <ArrowLeft className="h-5 w-5" aria-hidden />
        </button>
        <p className={EYEBROW}>{title}</p>
        <span className="ml-auto font-mono text-sm font-black text-muted tabular-nums">
          {index + 1}/{steps.length}
        </span>
      </div>
      <UIProgressBar value={index} max={steps.length} label={title} />

      <section className={`${themeSystem.card("default")} grid place-items-center gap-4 px-4 py-6 text-center`}>
        <p className="text-lg font-black text-ink">{t(`khmerPath.read.ask.${askKey}`)}</p>

        {step.kind === "sounds" ? (
          <div className="flex flex-wrap justify-center gap-3">
            {step.sounds.map((s) => (
              <button
                key={s}
                type="button"
                lang={pc.language} dir={pc.dir}
                onClick={() => {
                  void sayText(pc, s, step.audio[s]);
                  setHeard(new Set([...heard, s]));
                }}
                aria-label={t("khmerPath.read.hear", { text: s })}
                className={`relative min-w-20 rounded-2xl border-2 px-4 py-2 text-4xl font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300 ${
                  heard.has(s) ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200" : "border-line bg-surface text-ink hover:border-indigo-300"
                }`}
              >
                {s}
                {heard.has(s) ? <Check aria-hidden className="absolute right-1 top-1 h-4 w-4 text-emerald-600" /> : null}
              </button>
            ))}
          </div>
        ) : null}

        {step.kind === "picture" || step.kind === "listen" ? (
          <div className="flex items-center gap-4">
            <span lang={pc.language} dir={pc.dir} data-testid="read-word" className={BIG_KM}>
              {step.word.text}
            </span>
            <HearButton text={step.word.text} clip={step.word.audio} label={t("khmerPath.read.hear", { text: step.word.text })} />
          </div>
        ) : null}
        {step.kind === "listen" ? (
          <p className="text-sm text-muted">
            {help(step.word).sayAs ? <span className="font-mono font-bold">{help(step.word).sayAs}</span> : null}
            {help(step.word).sayAs && help(step.word).meaning ? " · " : null}
            {help(step.word).meaning}
          </p>
        ) : null}

        {step.kind === "sentence" ? (
          <>
            <div className="flex items-center gap-4">
              <span lang={pc.language} dir={pc.dir} data-testid="read-sentence" className="text-4xl font-bold leading-snug text-ink">
                {step.sentence.text}
              </span>
              <HearButton text={step.sentence.text} clip={step.sentence.audio} label={t("khmerPath.read.hear", { text: step.sentence.text })} />
            </div>
            {isScored(step) && step.sentence.question ? <p className="font-bold text-body">{step.sentence.question}</p> : null}
          </>
        ) : null}

        {step.kind === "build" ? (
          <>
            {step.word.picture ? <WordPicture id={pictureId(step.word.picture)} label={help(step.word).meaning || step.word.text} size={96} /> : null}
            <div className="flex items-center gap-3">
              <div className="flex gap-2" aria-label={t("khmerPath.read.slots")} data-word={step.word.text}>
                {/* Built: the pieces join into the word as it is written. */}
                {built.length === step.word.tiles.length ? (
                  <span
                    lang={pc.language} dir={pc.dir}
                    data-testid="read-built"
                    className="grid h-16 place-items-center rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-5 text-5xl font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                  >
                    {step.word.text}
                  </span>
                ) : null}
                {built.length === step.word.tiles.length ? null : step.word.tiles.map((_, k) => (
                  <span
                    key={k}
                    lang={pc.language} dir={pc.dir}
                    className={`grid h-16 min-w-14 place-items-center rounded-2xl border-2 border-dashed px-2 text-4xl font-bold ${
                      built[k] !== undefined ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200" : "border-line text-muted"
                    }`}
                  >
                    {built[k] !== undefined ? step.tiles[built[k]] : ""}
                  </span>
                ))}
              </div>
              <HearButton text={step.word.text} clip={step.word.audio} label={t("khmerPath.read.hear", { text: step.word.text })} />
            </div>
          </>
        ) : null}
      </section>

      {step.kind === "picture" ? (
        <div role="group" aria-label={t("khmerPath.read.choosePicture")} className="grid grid-cols-3 gap-3">
          {step.choices.map((p) => {
            const wrong = tried.has(p);
            const right = verdict === "correct" && p === step.word.picture;
            return (
              <button
                key={p}
                type="button"
                onClick={() => choose(p, step.word.picture ?? "", p)}
                disabled={wrong}
                aria-label={p}
                className={`relative grid aspect-square place-items-center rounded-3xl border-2 transition focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300 ${
                  right ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50" : wrong ? "border-line bg-surface opacity-40" : "border-line bg-surface hover:border-indigo-300"
                }`}
              >
                <WordPicture id={pictureId(p)} label={p} size={72} />
                {wrong ? <X aria-hidden className="absolute right-2 top-2 h-5 w-5 text-rose-500" /> : null}
                {right ? <Check aria-hidden className="absolute right-2 top-2 h-5 w-5 text-emerald-600" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {step.kind === "sentence" && isScored(step) ? (
        <div role="group" aria-label={t("khmerPath.read.chooseAnswer")} className="grid grid-cols-3 gap-3">
          {step.sentence.choices.map((c, k) => {
            const wrong = tried.has(c);
            const right = verdict === "correct" && c === step.sentence.answer;
            const picture = step.sentence.pictures?.[k];
            return (
              <button
                key={c}
                type="button"
                onClick={() => choose(c, step.sentence.answer, c)}
                disabled={wrong}
                aria-label={c}
                className={`relative grid min-h-24 place-items-center gap-1 rounded-3xl border-2 p-2 transition focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300 ${
                  right ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50" : wrong ? "border-line bg-surface opacity-40" : "border-line bg-surface hover:border-indigo-300"
                }`}
              >
                {picture ? <WordPicture id={pictureId(picture)} label={c} size={56} /> : null}
                <span lang={pc.language} dir={pc.dir} className="text-3xl font-bold text-ink">
                  {c}
                </span>
                {wrong ? <X aria-hidden className="absolute right-2 top-2 h-5 w-5 text-rose-500" /> : null}
                {right ? <Check aria-hidden className="absolute right-2 top-2 h-5 w-5 text-emerald-600" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {step.kind === "build" ? (
        <div role="group" aria-label={t("khmerPath.read.tiles")} className="flex flex-wrap justify-center gap-3">
          {step.tiles.map((tile, i) => {
            const used = built.includes(i);
            return (
              <button
                key={i}
                type="button"
                lang={pc.language} dir={pc.dir}
                onClick={() => tapTile(i)}
                disabled={used}
                aria-label={tile}
                className={`relative grid h-20 min-w-20 place-items-center rounded-3xl border-2 px-3 text-5xl font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300 ${
                  used ? "border-line bg-surface opacity-30" : missTile === i ? "border-rose-300 bg-rose-50 text-ink dark:bg-rose-950/40" : "border-line bg-surface text-ink hover:border-indigo-300"
                }`}
              >
                {tile}
                {missTile === i ? <X aria-hidden className="absolute right-1 top-1 h-4 w-4 text-rose-500" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {step.kind === "sounds" || step.kind === "listen" || (step.kind === "sentence" && !isScored(step)) ? (
        <UIButton fullWidth size="lg" onClick={advance} disabled={step.kind === "sounds" && heard.size < step.sounds.length}>
          {t("khmerPath.find.next")}
        </UIButton>
      ) : null}

      {verdict ? (
        <UIAnswerFlash
          tone={verdict}
          title={t(verdict === "correct" ? "khmerPath.find.right" : "khmerPath.find.notYet")}
          message={verdict === "correct" ? undefined : t("khmerPath.read.tryAgainText")}
          actionLabel={t(verdict === "correct" ? "khmerPath.find.next" : "khmerPath.find.tryAgain")}
          onAction={() => (verdict === "tryAgain" ? setVerdict(null) : advance())}
        />
      ) : null}
    </div>
  );
};
