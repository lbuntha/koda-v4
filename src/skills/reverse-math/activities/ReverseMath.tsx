import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import type { ActivityProps } from "../../types";
import type { ErrorKind } from "../../../lib/learning/events";
import { SkillRound, SPRING, isPractice, openWith, playCopy, useMotionOK, useSkillRound } from "../../kit";
import { useT } from "../../../lib/i18n";
import { themeSystem } from "../../../lib/themeSystem";
import { classifyUndo, type UndoMistake } from "../internal/chain";
import {
  acceptKey,
  deleteKey,
  parseEntry,
  plain,
  sameValue,
  stepLabel,
  undoLabel,
} from "../internal/format";
import { tx } from "../internal/i18n";
import {
  buildQuestion,
  forwardCheck,
  reverseHints,
  type ReverseQuestion,
  type ReverseSetup,
} from "../internal/questions";

/**
 * Reverse Math: the child is shown where a number ended up and works back to
 * where it started, undoing each step — last step first — then sees their
 * answer run forward to the same output.
 *
 * One screen for every mode. A lesson's spec decides what is asked; nothing
 * here branches on a level.
 */

export interface ReverseParams extends ReverseSetup {
  question?: ReverseSetup;
}

const setupOf = (params: ReverseParams): ReverseSetup => ({ ...params, ...params.question });
const freshSeed = (): string => Math.random().toString(36).slice(2, 10);

const MISTAKE_KIND: Record<UndoMistake, ErrorKind> = {
  same_op: "reversed",
  wrong_order: "reversed",
  kept_output: "off_by_more",
  off_by_one: "off_by_one",
  other: "off_by_more",
};

interface Board {
  qid: string;
  /** The machine has been turned round (undo modes). */
  reversed: boolean;
  /** think / write-equation: the first stage is done. */
  ready: boolean;
  entries: string[];
  active: number;
  marks: boolean[];
  /** Cards tapped, in order (undo-order, think). */
  picks: number[];
  /** A refused move's note — not an answer. */
  note?: string;
}

const card =
  "min-h-12 rounded-2xl border-2 border-b-4 border-line bg-surface px-4 py-2 text-lg font-black tabular-nums text-ink shadow-sm transition active:translate-y-0.5 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500";

export const ReverseMath: React.FC<ActivityProps<ReverseParams>> = ({ params, koda, onComplete, lesson }) => {
  useT();
  const motionOK = useMotionOK();
  const setup = useMemo(() => setupOf(params), [params]);
  const copy = playCopy(params);
  const practising = isPractice(setup);
  const total = setup.questionsPerRound ?? 6;
  const region = koda.ui.region;
  const speechEnabled = koda.config.isEnabled("audio_speech", true);
  const soundEnabled = koda.config.isEnabled("sound_chimes", true);
  const hapticsEnabled = koda.config.isEnabled("haptic_feedback", true);

  /* New numbers every play; StrictMode's second call of the same index gets the
     same question because neither the seed nor the seen set has moved. */
  const seed = useRef(freshSeed());
  const furthest = useRef(0);
  const seen = useRef(new Set<string>());
  const asked = useRef(new Map<number, ReverseQuestion>());
  const nextQuestion = useCallback((index: number) => {
    if (index === 1 && furthest.current > 1) {
      seed.current = freshSeed();
      seen.current = new Set();
      asked.current = new Map();
    }
    furthest.current = Math.max(furthest.current, index);
    const known = asked.current.get(index);
    if (known) return known;
    const q = buildQuestion(setup, index, seed.current, region, seen.current);
    asked.current.set(index, q);
    return q;
  }, [setup, region]);

  const round = useSkillRound({
    koda,
    totalQuestions: total,
    levelNumber: lesson?.levelNumber ?? 1,
    intro: practising ? undefined : copy.audioPrompt,
    resumable: practising,
    nextQuestion,
    onComplete,
  });
  const q = round.question as ReverseQuestion;
  const d = q.display;
  const steps = q.chain.steps;
  const undoing = q.rows.length > 0 && q.mode !== "forward";

  const fresh = (): Board => ({
    qid: q.id,
    reversed: practising,
    ready: !q.setupStage,
    entries: q.rows.map(() => ""),
    active: 0,
    marks: q.rows.map(() => false),
    picks: [],
  });
  const [stored, setStored] = useState<Board>(fresh);
  const board = stored.qid === q.id ? stored : fresh();
  const update = (next: Partial<Board>) => setStored({ ...board, ...next });
  const locked = Boolean(round.feedback);

  const sound = (name: "pop" | "success" | "error") => {
    if (soundEnabled && koda.sound.isEnabled()) koda.sound.play(name);
  };
  const buzz = (ok: boolean) => {
    if (!hapticsEnabled) return;
    if (ok) koda.haptics.success();
    else koda.haptics.pulse("error");
  };

  /* ---------- rows ---------- */

  const valueOf = (i: number): number | null => parseEntry(board.entries[i] ?? "", d);
  /** What row i starts from, as the child sees it. */
  const fromOf = (i: number): number | null => {
    if (i === 0) return q.mode === "forward" ? q.chain.start : q.chain.output;
    return valueOf(i - 1);
  };
  const showRows = q.rows.length > 0 && board.ready && (q.mode === "forward" || board.reversed);
  const allFilled = board.entries.every((e) => parseEntry(e, d) !== null);

  const type = (key: string) => {
    if (locked || !showRows) return;
    const i = board.active;
    const next = key === "del" ? deleteKey(board.entries[i], d) : acceptKey(board.entries[i], key, d);
    if (next === null) return;
    const entries = board.entries.slice();
    entries[i] = next;
    update({ entries, marks: board.marks.map((m, k) => (k === i ? false : m)), note: undefined });
    sound("pop");
  };

  /** OK: on to the next empty row, or Check once every row is filled. */
  const nextRow = () => {
    if (locked) return;
    const n = q.rows.length;
    for (let k = 1; k <= n; k += 1) {
      const i = (board.active + k) % n;
      if (board.entries[i] === "" || parseEntry(board.entries[i], d) === null) {
        update({ active: i });
        return;
      }
    }
    checkRows();
  };

  // A keyboard types into the active row too.
  const typeRef = useRef(type);
  typeRef.current = type;
  const checkRef = useRef<() => void>(() => {});
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (/^[0-9]$/.test(e.key) || e.key === ".") typeRef.current(e.key);
      else if (e.key === "Backspace") typeRef.current("del");
      else if (e.key === "Enter") checkRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const checkRows = () => {
    if (locked || !allFilled) return;
    const typed = board.entries.map((e) => parseEntry(e, d) as number);
    const wrong = typed.map((v, i) => !sameValue(v, q.rows[i], d));
    const correct = !wrong.includes(true);
    const first = wrong.indexOf(true);
    let mistake: UndoMistake = "other";
    if (!correct) {
      if (q.mode === "forward") {
        const from = first === 0 ? q.chain.start : typed[first - 1];
        mistake = Math.abs(typed[first] - q.rows[first]) === 1 ? "off_by_one" : typed[first] === from ? "kept_output" : "other";
      } else {
        mistake = classifyUndo(q.chain, first, first === 0 ? q.chain.output : typed[first - 1], typed[first]);
      }
    }
    update({ marks: wrong, active: correct ? board.active : first });
    sound(correct ? "success" : "error");
    buzz(correct);
    const s = q.mode === "forward" ? steps[Math.max(0, first)] : steps[steps.length - 1 - Math.max(0, first)];
    round.submit({
      correct,
      given: board.entries.join(","),
      expected: q.expected,
      errorKind: correct ? undefined : MISTAKE_KIND[mistake],
      title: tx(correct ? "right.title" : "wrong.title"),
      message: correct
        ? tx("right.check", { check: forwardCheck(q.chain, d) })
        : tx(`wrong.${mistake}`, { step: s ? stepLabel(s, d) : "", undo: s ? undoLabel(s, d) : "" }),
    });
  };
  checkRef.current = () => {
    if (showRows) { if (allFilled) checkRows(); else nextRow(); }
    else if (q.mode === "undo-order" && board.picks.length === (q.choices?.length ?? 0)) checkOrder();
  };

  /* ---------- cards ---------- */

  const choose = (i: number) => {
    if (locked || q.answer === undefined) return;
    if (q.setupStage === "pick-equation" && !board.ready) {
      if (i === q.answer) {
        update({ ready: true, note: undefined });
        sound("pop");
      } else {
        update({ note: tx("note.equation") });
        sound("error");
      }
      return;
    }
    const correct = i === q.answer;
    sound(correct ? "success" : "error");
    buzz(correct);
    let message = "";
    if (q.mode === "check") {
      const c = q.claim!;
      message = c.right
        ? tx("right.claimRight", { check: forwardCheck(q.chain, d) })
        : tx("right.claimWrong", { name: c.name, value: plain(c.value, d), start: plain(q.chain.start, d), check: forwardCheck(q.chain, d) });
    } else if (q.mode === "pick-undo") {
      message = tx("right.pick", { step: stepLabel(steps[0], d), undo: undoLabel(steps[0], d) });
    } else if (q.mode === "find-rule") {
      message = tx("right.rule", { rule: q.choices![q.answer].label });
    }
    round.submit({
      correct,
      given: q.choices![i].label,
      expected: q.expected,
      errorKind: correct ? undefined : q.mode === "pick-undo" && q.choices![i].label === stepLabel(steps[0], d) ? "reversed" : "unknown",
      title: tx(correct ? "right.title" : "wrong.title"),
      message: correct ? message : tx(q.mode === "check" ? "wrong.check" : q.mode === "pick-undo" ? "wrong.pick" : "wrong.rule"),
    });
  };

  /** think: build the machine card by card. A wrong card is refused, not scored. */
  const build = (i: number) => {
    if (locked || board.ready || !q.order) return;
    if (board.picks.includes(i)) return;
    const want = q.order[board.picks.length];
    if (i !== want) {
      update({ note: tx(board.picks.length === 0 ? "note.buildFirst" : "note.buildNext") });
      sound("error");
      return;
    }
    const picks = [...board.picks, i];
    update({ picks, ready: picks.length === q.order.length, note: undefined });
    sound("pop");
  };

  /** undo-order: tap the undo cards in order; tap a placed card to take it back. */
  const orderTap = (i: number) => {
    if (locked) return;
    const at = board.picks.indexOf(i);
    update({ picks: at >= 0 ? board.picks.slice(0, at) : [...board.picks, i], note: undefined });
    sound("pop");
  };
  const checkOrder = () => {
    if (locked || !q.order || board.picks.length !== q.order.length) return;
    const labels = (ix: number[]) => ix.map((k) => q.choices![k].label).join(" | ");
    const correct = labels(board.picks) === labels(q.order);
    sound(correct ? "success" : "error");
    buzz(correct);
    round.submit({
      correct,
      given: labels(board.picks),
      expected: q.expected,
      errorKind: correct ? undefined : "reversed",
      title: tx(correct ? "right.title" : "wrong.title"),
      message: correct ? tx("right.order") : tx("wrong.order", { step: stepLabel(steps[steps.length - 1], d) }),
    });
    if (!correct) update({ picks: [] });
  };

  const startOver = () => setStored({ ...fresh(), reversed: board.reversed, ready: board.ready, picks: board.ready ? board.picks : [] });
  const typedSomething = board.entries.some((e) => e !== "");

  /* ---------- hints ---------- */

  const hintRow = showRows ? board.active : 0;
  const hints = practising ? [] : openWith(copy.kidTip, reverseHints(q, hintRow, fromOf(hintRow)));

  /* ---------- drawing ---------- */

  const builtSteps = q.setupStage === "build" ? board.picks.map((k) => steps[q.order!.indexOf(k)]) : steps;
  const showMachine = q.mode !== "pick-undo" && q.mode !== "find-rule" && !(q.setupStage && !board.ready && q.setupStage === "pick-equation");
  const unknownWord = q.mode === "equation" || (q.setupStage === "pick-equation" && board.ready) ? "x" : "?";

  const renderMachine = () => {
    const forward = !board.reversed || q.mode === "forward" || q.mode === "check" || q.mode === "undo-order";
    // Only a forward question shows its start; anywhere else the start is the answer.
    const head = q.mode === "forward" ? plain(q.chain.start, d) : unknownWord;
    const tail = q.mode === "forward" ? "?" : plain(q.chain.output, d);
    const nodes = forward
      ? [{ k: "s", v: head, end: true }, ...builtSteps.map((s, i) => ({ k: `b${i}`, v: stepLabel(s, d), end: false })), { k: "e", v: tail, end: true }]
      : [
          { k: "e", v: plain(q.chain.output, d), end: true },
          ...[...steps].reverse().map((s, i) => ({ k: `r${i}`, v: q.showInverse ? undoLabel(s, d) : stepLabel(s, d), end: false })),
          { k: "s", v: unknownWord, end: true },
        ];
    const incomplete = q.setupStage === "build" && !board.ready;
    return (
      <div
        role="img"
        aria-label={forward
          ? tx("machine.forward", { steps: builtSteps.map((s) => stepLabel(s, d)).join(", "), out: tail })
          : tx("machine.reversed", { steps: [...steps].reverse().map((s) => undoLabel(s, d)).join(", "), out: plain(q.chain.output, d) })}
        className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2"
      >
        {nodes.map((n, i) => (
          // An arrow wraps with the box it points into, so a line never ends on an arrow.
          <span key={`${forward ? "f" : "r"}${n.k}`} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            {i > 0 && <span aria-hidden="true" className="text-lg font-black text-muted">{forward ? "→" : "←"}</span>}
            {incomplete && i === nodes.length - 1 && builtSteps.length < steps.length && (
              <>
                <span aria-hidden="true" className="grid h-10 min-w-12 place-items-center rounded-xl border-2 border-dashed border-line px-2 text-muted">…</span>
                <span aria-hidden="true" className="text-lg font-black text-muted">→</span>
              </>
            )}
            <motion.span
              aria-hidden="true"
              initial={motionOK ? { rotateY: 90, opacity: 0 } : false}
              animate={{ rotateY: 0, opacity: 1 }}
              transition={{ ...SPRING.enter, delay: motionOK ? i * 0.05 : 0 }}
              className={
                n.end
                  ? `grid h-10 min-w-10 place-items-center rounded-xl px-2.5 text-lg font-black tabular-nums ${
                      n.v === "?" || n.v === "x"
                        ? "border-2 border-dashed border-indigo-400 text-indigo-600 dark:text-indigo-300"
                        : "bg-indigo-50 text-ink dark:bg-indigo-950/50"
                    }`
                  : `grid h-10 min-w-12 place-items-center rounded-xl border-2 px-2 text-base font-black tabular-nums ${
                      forward
                        ? "border-indigo-300 bg-surface text-indigo-700 dark:border-indigo-700 dark:text-indigo-300"
                        : "border-emerald-400 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200"
                    }`
              }
            >
              {n.v}
            </motion.span>
          </span>
        ))}
      </div>
    );
  };

  const renderRows = () => (
    <div role="group" aria-label={tx("rows.group")} className="mx-auto grid grid-cols-[auto_auto_auto_auto] items-center gap-x-2 gap-y-2">
      {q.rows.map((_, i) => {
        const s = q.mode === "forward" ? steps[i] : steps[steps.length - 1 - i];
        const from = fromOf(i);
        const last = i === q.rows.length - 1;
        const entry = board.entries[i];
        const isActive = !locked && board.active === i;
        const wrong = board.marks[i];
        const done = round.feedback?.status === "correct";
        const name = q.mode === "forward"
          ? tx(last ? "slot.out" : "slot.after", { n: i + 1 })
          : last ? tx(unknownWord === "x" ? "slot.x" : "slot.start") : tx("slot.before", { n: i + 1 });
        const op = q.mode === "forward" || q.showInverse
          ? (q.mode === "forward" ? stepLabel(s, d) : undoLabel(s, d))
          : tx("rows.undoOf", { step: stepLabel(s, d) });
        return (
          <div key={i} className="contents text-xl font-black tabular-nums">
            <span className="text-right text-xl font-black tabular-nums text-ink">{from === null ? "?" : plain(from, d)}</span>
            <span className={q.mode === "forward" || q.showInverse ? "text-xl font-black tabular-nums text-indigo-600 dark:text-indigo-300" : "text-sm font-bold text-muted"}>{op}</span>
            <span aria-hidden="true" className="text-xl font-black text-muted">=</span>
            <button
              type="button"
              aria-label={tx(entry ? "slot.filled" : "slot.empty", { name, value: entry })}
              aria-pressed={isActive}
              disabled={locked}
              onClick={() => update({ active: i })}
              className={`grid h-11 min-w-20 place-items-center rounded-xl border-2 px-3 text-xl font-black tabular-nums transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                wrong
                  ? "border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                  : done
                    ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                    : entry === ""
                      ? `border-dashed border-indigo-400 bg-surface dark:border-indigo-500 ${isActive ? "ring-4 ring-indigo-500/30" : ""}`
                      : `border-indigo-500 bg-surface text-indigo-700 dark:text-indigo-300 ${isActive ? "ring-4 ring-indigo-500/30" : ""}`
              }`}
            >
              {wrong && <span className="sr-only">✗ </span>}
              {entry || (last && q.mode !== "forward" ? <span className="text-sm font-bold text-muted">{tx(unknownWord === "x" ? "slot.xShort" : "slot.startShort")}</span> : "")}
            </button>
          </div>
        );
      })}
    </div>
  );

  const renderPad = () => (
    // Whole numbers: 1–8 / 9 0 ⌫ OK. With a point: 1–5 / 6–0 / . ⌫ OK — never a key alone on a row.
    <div role="group" aria-label={tx("pad.group")} className={`mx-auto grid w-full gap-2 ${d.entry === "decimal" ? "max-w-[20rem] grid-cols-5" : "max-w-[18rem] grid-cols-4"}`}>
      {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((k) => (
        <button key={k} type="button" disabled={locked} aria-label={tx("pad.digit", { digit: k })} onClick={() => type(k)} className={`${themeSystem.button("secondary", "choice")} !h-12 !w-full`}>
          {k}
        </button>
      ))}
      {d.entry === "decimal" && (
        <button type="button" disabled={locked} aria-label={tx("pad.point")} onClick={() => type(".")} className={`${themeSystem.button("secondary", "choice")} !h-12 !w-full`}>.</button>
      )}
      <button type="button" disabled={locked} aria-label={tx("pad.delete")} onClick={() => type("del")} className={`${themeSystem.button("secondary", "choice")} !h-12 !w-full`}>⌫</button>
      <button type="button" disabled={locked} aria-label={tx("pad.next")} onClick={nextRow} className={`${themeSystem.button("secondary", "choice")} !h-12 !w-full !text-base ${d.entry === "decimal" ? "col-span-3" : ""}`}>{tx("pad.nextShort")}</button>
    </div>
  );

  const mainButton = "min-h-12 w-full max-w-xs rounded-2xl bg-indigo-600 px-6 py-2 text-base font-black text-white shadow-sm transition disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2";

  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={tx("title")}
      round={round}
      totalQuestions={total}
      prompt={q.prompt ?? ""}
      onExit={() => koda.ui.exit()}
      hints={hints}
      iconName="rocket"
      iconTone="purple"
      onStartOver={!locked && typedSomething ? startOver : undefined}
      onReadAloud={practising || !speechEnabled ? undefined : () => {
        round.useSupport("audio_replay");
        void koda.speech.say(q.prompt ?? "", { rate: koda.config.get("speechRate", 1) });
      }}
    >
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4">
        {q.words && (
          <p className="w-full rounded-2xl border border-line bg-surface p-4 text-base leading-relaxed text-ink">{q.words}</p>
        )}

        {q.equation && (q.mode === "equation" || q.mode === "check" || board.ready) && (
          <p aria-label={tx("equation.label", { equation: q.equation })} className="text-2xl font-black tabular-nums text-ink">{q.equation}</p>
        )}

        {q.mode === "find-rule" && q.pairs && (
          <table className="border-separate border-spacing-x-4 border-spacing-y-1 text-center text-lg font-black tabular-nums">
            <thead>
              <tr className="text-sm font-bold text-muted"><th scope="col">{tx("rule.in")}</th><th aria-hidden="true" /><th scope="col">{tx("rule.out")}</th></tr>
            </thead>
            <tbody>
              {q.pairs.map(([a, b]) => (
                <tr key={a}><td className="text-ink">{plain(a, d)}</td><td aria-hidden="true" className="text-muted">→</td><td className="text-indigo-700 dark:text-indigo-300">{plain(b, d)}</td></tr>
              ))}
            </tbody>
          </table>
        )}

        {q.mode === "pick-undo" && (
          <div className="flex flex-col items-center gap-1">
            <span className="text-sm font-bold text-muted">{tx("pick.box")}</span>
            <span className="grid h-14 min-w-20 place-items-center rounded-xl border-2 border-indigo-300 bg-surface px-4 text-2xl font-black text-indigo-700 dark:border-indigo-700 dark:text-indigo-300">{stepLabel(steps[0], d)}</span>
          </div>
        )}

        {showMachine && renderMachine()}

        {/* think: build the machine from the words */}
        {q.setupStage === "build" && !board.ready && (
          <div className="flex w-full flex-col items-center gap-2">
            <span className="text-sm font-bold text-muted">{tx("build.ask")}</span>
            <div role="group" aria-label={tx("build.group")} className="flex flex-wrap justify-center gap-2">
              {q.choices!.map((c, i) => (
                <button key={i} type="button" disabled={locked || board.picks.includes(i)} aria-label={c.spoken} onClick={() => build(i)} className={card}>{c.label}</button>
              ))}
            </div>
          </div>
        )}

        {/* write-equation: choose the story's equation */}
        {q.setupStage === "pick-equation" && !board.ready && (
          <div className="flex w-full flex-col items-center gap-2">
            <span className="text-sm font-bold text-muted">{tx("equation.ask")}</span>
            <div role="group" aria-label={tx("equation.group")} className="flex w-full flex-col items-stretch gap-2">
              {q.choices!.map((c, i) => (
                <button key={i} type="button" disabled={locked} onClick={() => choose(i)} className={card}>{c.label}</button>
              ))}
            </div>
          </div>
        )}

        {/* one-tap answers */}
        {(q.mode === "pick-undo" || q.mode === "find-rule" || q.mode === "check") && (
          <div role="group" aria-label={tx("choices")} className={`grid w-full gap-2 ${q.mode === "check" ? "grid-cols-2" : q.mode === "find-rule" && steps.length > 1 ? "grid-cols-1" : "grid-cols-2"}`}>
            {q.choices!.map((c, i) => (
              <button key={i} type="button" disabled={locked} aria-label={c.spoken} onClick={() => choose(i)} className={card}>{c.label}</button>
            ))}
          </div>
        )}

        {/* undo-order */}
        {q.mode === "undo-order" && (
          <div className="flex w-full flex-col items-center gap-3">
            <ol aria-label={tx("order.placed")} className="flex min-h-12 flex-wrap items-center justify-center gap-2">
              {q.order!.map((_, k) => {
                const at = board.picks[k];
                return (
                  <li key={k} className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-muted">{k + 1}.</span>
                    {at === undefined
                      ? <span className="grid h-12 min-w-16 place-items-center rounded-xl border-2 border-dashed border-line text-muted">·</span>
                      : <button type="button" disabled={locked} aria-label={tx("order.takeBack", { step: q.choices![at].spoken })} onClick={() => orderTap(at)} className={`${card} border-emerald-400`}>{q.choices![at].label}</button>}
                  </li>
                );
              })}
            </ol>
            <div role="group" aria-label={tx("order.cards")} className="flex flex-wrap justify-center gap-2">
              {q.choices!.map((c, i) => (
                <button key={i} type="button" disabled={locked || board.picks.includes(i)} aria-label={c.spoken} onClick={() => orderTap(i)} className={card}>{c.label}</button>
              ))}
            </div>
            <button type="button" onClick={checkOrder} disabled={locked || board.picks.length !== q.order!.length} className={mainButton}>{tx("check")}</button>
          </div>
        )}

        {board.note && <p role="status" className="text-center text-sm font-bold text-rose-600 dark:text-rose-300">{board.note}</p>}

        {/* turn the machine round */}
        {undoing && board.ready && !board.reversed && (
          <button type="button" onClick={() => { update({ reversed: true }); sound("pop"); }} disabled={locked} className={mainButton}>
            ↺ {tx("reverse")}
          </button>
        )}

        {showRows && (
          <>
            {renderRows()}
            {renderPad()}
            <button type="button" onClick={checkRows} disabled={locked || !allFilled} className={mainButton}>{tx("check")}</button>
          </>
        )}
      </div>
    </SkillRound>
  );
};

