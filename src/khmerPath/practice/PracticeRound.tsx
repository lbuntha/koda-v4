/**
 * Practice to mastery: one question at a time until the meter reaches 100.
 *
 * Right +15, wrong −8; from 80 the Challenge Zone (harder questions, +10 / −10).
 * A wrong answer opens the why card and the question comes back two later. The
 * meter is kept per stop on this device, so a child who leaves comes back to it.
 * The meter's points are mastery, not XP: on mastery the round is scored by the
 * skills' own rule (`scoreRound` on first-try answers) and recorded like a skill.
 */

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Volume2, X, Zap } from "lucide-react";
import { UIButton } from "../../components/ui";
import { themeSystem } from "../../lib/themeSystem";
import { useT } from "../../lib/i18n";
import { WordPicture } from "../../puzzles/ui/WordPicture";
import { scoreRound } from "../../skills/kit/round/scoreRound";
import { pictureId, type PathWord } from "../content";
import { seedOf } from "../find";
import { helpOf } from "../items";
import { KhmerPathRecorder, type RoundKind } from "../learning";
import { glyph } from "../letters";
import { Missed } from "../missed";
import { sayLetter, sayText, usePathCourse } from "../pathCourse";
import { CHALLENGE_AT, MASTERED, PracticeScores, missedAgain, nextQuestion, scoreAfter, startQueue, type QueueState } from "./mastery";
import type { PracticeQuestion } from "./questions";
import { WhyCard } from "./WhyCard";

/** How long a right answer stays on screen before the next question. */
export const ADVANCE_MS = 650;

interface Props {
  stopId: string;
  title: string;
  questions: { normal: PracticeQuestion[]; challenge: PracticeQuestion[] };
  log: { kind: RoundKind; stopId: string };
  /** The stop's hint (how its letter sounds), for a word's why card. */
  hint?: string;
  onBack(): void;
  onMastered(result: { stars: 1 | 2 | 3; xp: number; mistakes: number }): void;
  /** A short quiz instead: this many questions, nothing kept or logged, then its first-try score. */
  quiz?: { length: number; onDone(firstTry: number, total: number): void };
}

const EYEBROW = "text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300";
const CHOICE = "relative grid place-items-center rounded-3xl border-2 transition focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300";

const isLetterQ = (q: PracticeQuestion): q is Extract<PracticeQuestion, { kind: "hearLetter" | "same" | "picture" }> =>
  q.kind === "hearLetter" || q.kind === "same" || q.kind === "picture";

function expectedOf(q: PracticeQuestion): string {
  if (isLetterQ(q)) return q.answer.letter;
  if (q.kind === "readPick") return q.word.picture ?? "";
  if (q.kind === "gap") return q.word.tiles[q.at];
  if (q.kind === "build") return q.word.text;
  return "sentence" in q ? q.sentence.answer : "";
}


export const PracticeRound: React.FC<Props> = ({ stopId, title, questions, log, hint, onBack, onMastered, quiz }) => {
  const { t } = useT();
  const pc = usePathCourse();
  const [start] = useState(() => {
    const saved = pc.logs && !quiz ? PracticeScores.get(pc.id, stopId) : 0;
    const score = saved >= MASTERED ? 0 : saved;
    const first = nextQuestion(startQueue(questions.normal, questions.challenge, seedOf(stopId)), score);
    return { score, ...first };
  });
  const [score, setScore] = useState(start.score);
  const [q, setQ] = useState<PracticeQuestion>(start.q);
  const [served, setServed] = useState(0);
  const [verdict, setVerdict] = useState<"right" | "wrong" | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [built, setBuilt] = useState<number[]>([]);
  const [float, setFloat] = useState<{ n: number; at: number } | null>(null);
  const live = useRef({ queue: start.s as QueueState<PracticeQuestion>, firstTry: 0, answered: 0, mistakes: 0, finished: false });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recorder = useRef<KhmerPathRecorder | null>(null);
  if (pc.logs && !quiz) recorder.current ??= new KhmerPathRecorder(log.kind, log.stopId, pc.id);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  // The question on screen goes in the learning log (once, however often it renders); a hear question says itself.
  useEffect(() => {
    if (q.scored) recorder.current?.present(served, { taskKind: `path_${q.kind}`, prompt: q.kind, expected: expectedOf(q), itemCount: "choices" in q ? q.choices.length : undefined });
    if (q.kind === "hearLetter") void sayLetter(pc, q.answer.letter);
    if (q.kind === "picture" && q.answer.word) void sayText(pc, q.answer.word.km, q.answer.word.audio);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per question served
  }, [served]);

  const finish = () => {
    const l = live.current;
    if (l.finished) return;
    l.finished = true;
    const sc = scoreRound({ correctFirstTry: l.firstTry, total: Math.max(1, l.answered) });
    recorder.current?.complete(sc.stars, sc.xp);
    onMastered({ stars: sc.stars, xp: sc.xp, mistakes: l.mistakes });
  };

  const advance = (now: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (quiz && live.current.answered >= quiz.length) {
      if (live.current.finished) return;
      live.current.finished = true;
      return quiz.onDone(live.current.firstTry, live.current.answered);
    }
    if (!quiz && now >= MASTERED) return finish();
    const r = nextQuestion(live.current.queue, now);
    live.current.queue = r.s;
    setQ(r.q);
    setServed((n) => n + 1);
    setVerdict(null);
    setPicked(null);
    setBuilt([]);
    setFloat(null);
  };

  /** One answer to the question on screen: right or wrong, once. */
  const answer = (right: boolean, label: string) => {
    if (verdict) return;
    recorder.current?.tapped(served, label, right);
    const l = live.current;
    if (pc.logs && !quiz && isLetterQ(q)) {
      if (right) Missed.clear(pc.id, q.answer.id);
      else Missed.mark(pc.id, q.answer.id);
    }
    let now = score;
    if (q.scored) {
      now = scoreAfter(score, right);
      l.answered += 1;
      if (right) l.firstTry += 1;
      else l.mistakes += 1;
      setScore(now);
      setFloat({ n: now - score, at: served });
      if (pc.logs && !quiz) PracticeScores.set(pc.id, stopId, now);
    }
    if (right) {
      setVerdict("right");
      timer.current = setTimeout(() => advance(now), ADVANCE_MS);
    } else {
      setVerdict("wrong");
      l.queue = missedAgain(l.queue, q);
    }
  };

  const choose = (value: string, right: boolean, label = value) => {
    if (verdict) return;
    setPicked(value);
    answer(right, label);
  };

  const tapTile = (i: number) => {
    if (q.kind !== "build" || verdict || built.includes(i)) return;
    const want = q.word.tiles[built.length];
    if (q.tiles[i] !== want) {
      setPicked(String(i));
      return answer(false, q.tiles[i]);
    }
    const next = [...built, i];
    setBuilt(next);
    if (next.length === q.word.tiles.length) answer(true, q.word.text);
  };

  const zone = !quiz && score >= CHALLENGE_AT;
  /** The bar: the meter, or a quiz's questions answered. */
  const shown = quiz ? Math.round((live.current.answered / quiz.length) * 100) : score;
  const mark = (value: string, right: boolean) =>
    picked === value ? (right ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50" : "border-rose-300 bg-rose-50 dark:bg-rose-950/40") : verdict === "wrong" && right ? "border-emerald-300" : "border-line bg-surface hover:border-indigo-300";
  const icon = (value: string, right: boolean) =>
    picked === value ? right ? <Check aria-hidden className="absolute right-2 top-2 h-5 w-5 text-emerald-600" /> : <X aria-hidden className="absolute right-2 top-2 h-5 w-5 text-rose-500" /> : null;
  const help = (w: PathWord) => (pc.readHelp ? helpOf(w, pc.readHelp).meaning : "");
  const sentenceMeaning = "sentence" in q && pc.readHelp ? helpOf(q.sentence, pc.readHelp).meaning : "";
  const hearBtn = (onHear: () => void, big = false) => (
    <button
      type="button"
      onClick={onHear}
      aria-label={t("khmerPath.practice.hear")}
      className={`grid shrink-0 place-items-center rounded-full bg-indigo-600 text-white shadow-lg transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300 ${big ? "h-24 w-24" : "h-12 w-12"}`}
    >
      <Volume2 className={big ? "h-10 w-10" : "h-6 w-6"} aria-hidden />
    </button>
  );

  return (
    <div className="mx-auto max-w-xl space-y-4 pb-40">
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
        <p lang={pc.language} className="text-lg font-black text-ink">
          {title}
        </p>
        <div
          role="progressbar"
          aria-label={t("khmerPath.practice.meter")}
          aria-valuemin={0}
          aria-valuemax={quiz ? quiz.length : MASTERED}
          aria-valuenow={quiz ? live.current.answered : score}
          className="relative ml-1 h-3 flex-1 overflow-hidden rounded-full bg-indigo-100 dark:bg-indigo-950/60"
        >
          <div
            className={`h-full rounded-full transition-[width] duration-500 ${zone ? "bg-gradient-to-r from-cyan-500 to-indigo-600" : "bg-indigo-600"}`}
            style={{ width: `${shown}%` }}
          />
        </div>
        <span className="relative w-9 text-right font-mono text-sm font-black tabular-nums text-ink">
          {quiz ? `${live.current.answered}/${quiz.length}` : score}
          {!quiz && float && float.n !== 0 ? (
            <span
              key={float.at}
              aria-hidden
              className={`absolute -top-5 right-0 animate-[haptic-pop_500ms_ease-out] text-xs font-black ${float.n > 0 ? "text-emerald-600" : "text-rose-500"}`}
            >
              {float.n > 0 ? `+${float.n}` : `−${-float.n}`}
            </span>
          ) : null}
        </span>
      </div>
      {zone ? (
        <p className={`${EYEBROW} flex items-center gap-1 text-cyan-700 dark:text-cyan-300`}>
          <Zap className="h-3.5 w-3.5" aria-hidden />
          {t("khmerPath.practice.challenge")}
        </p>
      ) : null}

      <section data-testid="practice-card" data-kind={q.kind} className={`${themeSystem.card("default")} grid place-items-center gap-4 px-4 py-6 text-center`}>
        <p className="text-lg font-black text-ink">{t(`khmerPath.practice.ask.${q.kind}`)}</p>

        {q.kind === "hearLetter" ? hearBtn(() => void sayLetter(pc, q.answer.letter), true) : null}
        {q.kind === "same" ? (
          <span lang={pc.language} dir={pc.dir} data-testid="practice-shown" className="text-[6rem] font-bold leading-none text-ink">
            {glyph(q.answer.letter)}
          </span>
        ) : null}
        {q.kind === "picture" && q.answer.word?.picture ? (
          <button type="button" onClick={() => void sayText(pc, q.answer.word!.km, q.answer.word!.audio)} aria-label={t("khmerPath.practice.hear")} className="rounded-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300">
            <WordPicture id={pictureId(q.answer.word.picture)} label={q.answer.word.en} size={120} />
          </button>
        ) : null}

        {q.kind === "readPick" ? (
          <div className="flex items-center gap-3">
            <span lang={pc.language} dir={pc.dir} data-testid="practice-word" className="text-6xl font-bold leading-tight text-ink">
              {q.word.text}
            </span>
            {q.hear && verdict ? hearBtn(() => void sayText(pc, q.word.text, q.word.audio)) : null}
          </div>
        ) : null}

        {q.kind === "gap" || q.kind === "build" ? (
          <>
            {q.word.picture ? <WordPicture id={pictureId(q.word.picture)} label={help(q.word) || q.word.text} size={96} /> : null}
            <div className="flex flex-wrap justify-center gap-2" aria-label={t("khmerPath.practice.slots")} data-word={q.word.text} data-at={q.kind === "gap" ? q.at : undefined} lang={pc.language} dir={pc.dir}>
              {q.word.tiles.map((tile, k) => {
                const filled = q.kind === "gap" ? k !== q.at || verdict === "right" : built[k] !== undefined;
                const shown = q.kind === "gap" ? tile : built[k] !== undefined ? q.tiles[built[k]] : "";
                const isGap = q.kind === "gap" && k === q.at;
                return (
                  <span
                    key={k}
                    className={`grid h-16 min-w-14 place-items-center rounded-2xl border-2 px-2 text-4xl font-bold ${
                      filled ? (isGap || q.kind === "build" ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200" : "border-transparent text-ink") : "border-dashed border-indigo-300 text-muted"
                    }`}
                  >
                    {filled ? shown : ""}
                  </span>
                );
              })}
            </div>
          </>
        ) : null}

        {q.kind === "answer" || q.kind === "read" ? (
          <>
            <div className="flex items-center gap-3">
              <span lang={pc.language} dir={pc.dir} data-testid="practice-sentence" className="text-4xl font-bold leading-snug text-ink">
                {q.sentence.text}
              </span>
              {hearBtn(() => void sayText(pc, q.sentence.text, q.sentence.audio))}
            </div>
            {q.kind === "answer" && q.sentence.question ? <p className="font-bold text-body">{q.sentence.question}</p> : null}
            {sentenceMeaning && (
              <details key={served} className="text-sm text-body">
                <summary className="cursor-pointer font-semibold text-indigo-700 dark:text-indigo-300">{t("reader.showMeaning")}</summary>
                <p className="mt-2" lang={pc.readHelp ?? undefined}>{sentenceMeaning}</p>
              </details>
            )}
          </>
        ) : null}
      </section>

      {isLetterQ(q) ? (
        <div role="group" aria-label={t("khmerPath.practice.choose")} className={`grid gap-3 ${q.choices.length > 3 ? "grid-cols-4" : "grid-cols-3"}`}>
          {q.choices.map((c) => {
            const right = c.id === q.answer.id;
            return (
              <button key={c.id} type="button" disabled={Boolean(verdict)} onClick={() => choose(c.id, right, c.letter)} aria-label={glyph(c.letter)} className={`${CHOICE} aspect-square text-5xl font-bold text-ink ${mark(c.id, right)}`}>
                <span lang={pc.language} dir={pc.dir}>
                  {glyph(c.letter)}
                </span>
                {icon(c.id, right)}
              </button>
            );
          })}
        </div>
      ) : null}

      {q.kind === "readPick" ? (
        <div role="group" aria-label={t("khmerPath.practice.choose")} className="grid grid-cols-3 gap-3">
          {q.choices.map((p) => {
            const right = p === q.word.picture;
            return (
              <button key={p} type="button" disabled={Boolean(verdict)} onClick={() => choose(p, right)} aria-label={p} className={`${CHOICE} aspect-square ${mark(p, right)}`}>
                <WordPicture id={pictureId(p)} label={p} size={72} />
                {icon(p, right)}
              </button>
            );
          })}
        </div>
      ) : null}

      {q.kind === "gap" ? (
        <div role="group" aria-label={t("khmerPath.practice.choose")} className="grid grid-cols-3 gap-3">
          {q.choices.map((c) => {
            const right = c === q.word.tiles[q.at];
            return (
              <button key={c} type="button" disabled={Boolean(verdict)} onClick={() => choose(c, right)} aria-label={c} lang={pc.language} dir={pc.dir} className={`${CHOICE} h-20 text-5xl font-bold text-ink ${mark(c, right)}`}>
                {c}
                {icon(c, right)}
              </button>
            );
          })}
        </div>
      ) : null}

      {q.kind === "build" ? (
        <div role="group" aria-label={t("khmerPath.practice.tiles")} className="flex flex-wrap justify-center gap-3">
          {q.tiles.map((tile, i) => {
            const used = built.includes(i);
            const missed = picked === String(i);
            return (
              <button
                key={i}
                type="button"
                lang={pc.language}
                dir={pc.dir}
                onClick={() => tapTile(i)}
                disabled={used || Boolean(verdict)}
                aria-label={tile}
                className={`${CHOICE} h-20 min-w-20 px-3 text-5xl font-bold text-ink ${used ? "border-line bg-surface opacity-30" : missed ? "border-rose-300 bg-rose-50 dark:bg-rose-950/40" : "border-line bg-surface hover:border-indigo-300"}`}
              >
                {tile}
                {missed ? <X aria-hidden className="absolute right-1 top-1 h-4 w-4 text-rose-500" /> : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {q.kind === "answer" ? (
        <div role="group" aria-label={t("khmerPath.practice.choose")} className="grid grid-cols-2 gap-3">
          {q.sentence.choices.map((c, k) => {
            const right = c === q.sentence.answer;
            const picture = q.sentence.pictures?.[k];
            return (
              <button key={c} type="button" disabled={Boolean(verdict)} onClick={() => choose(c, right)} aria-label={c} lang={pc.language} dir={pc.dir} className={`${CHOICE} min-h-20 gap-1 p-3 text-3xl font-bold text-ink ${mark(c, right)}`}>
                {picture ? <WordPicture id={pictureId(picture)} label={c} size={64} /> : null}
                <span>{c}</span>
                {icon(c, right)}
              </button>
            );
          })}
        </div>
      ) : null}

      {q.kind === "read" ? (
        <UIButton fullWidth size="lg" onClick={() => advance(score)}>
          {t("khmerPath.practice.next")}
        </UIButton>
      ) : null}

      {verdict === "right" ? (
        <p role="status" className="text-center text-lg font-black text-emerald-700 dark:text-emerald-300">
          {t("khmerPath.practice.right")}
        </p>
      ) : null}
      {verdict === "wrong" ? <WhyCard why={q.why} hint={hint} onGotIt={() => advance(score)} /> : null}
    </div>
  );
};
