import React, { useState } from "react";
import { Undo2 } from "lucide-react";
import type { ActivityProps } from "../../types";
import { composeHints, modeAt, openWith } from "../../kit";
import {
  CHUNK_STEPS,
  buildChunkQuestion,
  chunkBlockedBecause,
  stepsThatFit,
  type ChunkMode,
  type ChunkQuestion,
  type ChunkSetup,
} from "../internal/data/divisionChunk";
import { td } from "../internal/i18n";
import { Slot } from "../internal/ui/Answers";
import { NumberPad } from "../internal/ui/NumberPad";
import { ChunkRows } from "../internal/ui/printed";
import { useDivisionRound } from "../internal/useDivisionRound";
import { themeSystem } from "../../../lib/themeSystem";

/**
 * Take away lots you are sure of, and keep the tally.
 *
 * The answer is never typed here. It accumulates: every chunk a child takes adds
 * its multiplier to a running tally, and when nothing more will fit, the tally
 * is already the quotient and what is left on the board is already the
 * remainder. That is the point of the method — it turns "what is 736 ÷ 8?" into
 * a sequence of questions a child can answer without hesitating.
 */

interface ChunkParams {
  question?: ChunkSetup;
  mode?: ChunkMode;
  questionsPerRound?: number;
}

export function buildQuestion(params: ChunkParams, index: number, seen?: Set<string>): ChunkQuestion {
  const setup: ChunkSetup = { ...params, ...params.question };
  const mode = modeAt<ChunkMode>(setup, index + 1, "chunks");
  return buildChunkQuestion(setup, mode, index, seen);
}

export const promptFor = (question: ChunkQuestion): string => question.prompt;

/**
 * The ladder, opening with the lesson's own words.
 *
 * All fifty-six division lessons author a `kidTip` and, until this, not one
 * was read: these ladders took the question and nothing else. `openWith`
 * puts it back as rung one without costing the worked step — see the kit.
 */
export function chunkHints(question: ChunkQuestion, kidTip?: string): string[] {
  return openWith(kidTip, chunkHintsRungs(question));
}

function chunkHintsRungs(question: ChunkQuestion): string[] {
  const ten = question.divisor * 10;
  return question.mode === "big_chunks"
    ? composeHints(
        td("chunk.hint.big1", { d: question.divisor, ten }),
        td("chunk.hint.big2", { twenty: question.divisor * 20 }),
        td("chunk.hint.big3", { goes: question.maxChunks ?? 3 }),
      )
    : composeHints(
        td("chunk.hint.lots1", { d: question.divisor }),
        td("chunk.hint.lots2", { d: question.divisor, ten }),
        td("chunk.hint.lots3", { d: question.divisor }),
      );
}

export const ChunkPad: React.FC<ActivityProps<ChunkParams>> = (props) => {
  const notation = props.koda.config.get("remainderNotation", "r");
  const [taken, setTaken] = useState<number[]>([]);
  const [typed, setTyped] = useState("");
  const left = (question: ChunkQuestion) => question.dividend - taken.reduce((a, b) => a + b, 0) * question.divisor;
  const play = useDivisionRound<ChunkSetup, ChunkQuestion>(props, {
    build: buildQuestion,
    hints: chunkHints,
    title: td("chunk.title"),
    icon: { iconName: "Minus", iconTone: "purple" },
    reset: () => {
      setTaken([]);
      setTyped("");
    },
    clear: () => setTyped(""),
    light: (question) => stepsThatFit(left(question), question.divisor)[0] ?? -1,
  });
  const { question, busy, guide } = play;
  const { divisor, maxChunks } = question;
  const remaining = left(question);
  const done = chunkBlockedBecause(question, taken) === null;

  const take = (step: number): void => {
    if (step * divisor > remaining || (maxChunks !== undefined && taken.length >= maxChunks)) {
      play.refuse();
      guide.stumbled();
      return;
    }
    play.move();
    setTaken([...taken, step]);
  };

  return play.frame(<>
    <p className="text-center text-base text-muted">
      {done ? td("chunk.howMany", { d: divisor }) : td("chunk.takeLots", { d: divisor })}
    </p>
    <div className="rounded-2xl bg-surface p-3 text-center">
      <p className="text-base text-muted">{td("chunk.left")}</p>
      <p data-testid="remaining" className="text-3xl font-bold tabular-nums text-ink">{remaining}</p>
    </div>
    {taken.length > 0 && (
      <ol className="flex flex-col items-center gap-1 text-lg tabular-nums text-ink">
        {taken.map((step, i) => <li key={`${step}-${i}`}>{step} × {divisor} = {step * divisor}</li>)}
      </ol>
    )}
    {maxChunks !== undefined && !done && (
      <p className="text-center text-base text-muted">{td("chunk.atMost", { max: maxChunks, count: taken.length })}</p>
    )}
    {!done && (
      <div className="flex flex-wrap justify-center gap-2">
        {CHUNK_STEPS.filter((step) => step * divisor <= question.dividend).map((step) => (
          <button key={step} type="button" onClick={() => take(step)} disabled={busy}
            aria-label={`${td("chunk.takeLabel", { step, d: divisor })}${guide.target === step ? td("chunk.next") : ""}`}
            className={themeSystem.button("secondary", "md", `min-h-12 text-base${guide.target === step ? " ring-4 ring-indigo-500" : ""}`)}>
            {step} × {divisor}
          </button>
        ))}
      </div>
    )}
    <div className="flex justify-center">
      <button type="button" onClick={() => { play.move(); setTaken(taken.slice(0, -1)); setTyped(""); }}
        disabled={taken.length === 0 || busy} aria-label={td("chunk.undoLabel")}
        className={themeSystem.button("ghost", "md", "min-h-12")}>
        <Undo2 aria-hidden="true" />
        {td("undo")}
      </button>
    </div>
    {/* Adding up the lots is the last step, and it is the child's. */}
    {done && <>
      <div className="flex justify-center">
        <Slot value={typed} active label={td("chunk.lotsLabel", { value: typed || td("place.empty") })} onPick={() => undefined} disabled={busy} />
      </div>
      <NumberPad onDigit={(n) => setTyped((value) => (value.length >= 3 ? value : value + n))}
        onBackspace={() => setTyped((value) => value.slice(0, -1))} disabled={busy} canSubmit={typed !== ""}
        onSubmit={() => play.judge(Number(typed) === question.quotient,
          question.remainder === 0 ? typed : `${typed} ${notation} ${remaining}`,
          td("chunk.taken", { count: taken.length, steps: taken.join(" + "), d: divisor }))} />
    </>}
  </>, taken.length > 0);
};

/* -------------------------------------------------------------------------- */
/* On paper                                                                    */
/* -------------------------------------------------------------------------- */

export function printedFor(question: ChunkQuestion): { text: string; answer: string } | null {
  return {
    text: `${question.dividend} ÷ ${question.divisor} =        (${td("chunk.printed", { d: question.divisor })})`,
    answer: question.expected,
  };
}

export function methodFor(): string[] {
  return [
    td("chunk.method1"),
    td("chunk.method2"),
    td("chunk.method3"),
  ];
}

/** Rows to write each chunk and what it takes away. */
export const figureFor = (question: ChunkQuestion): React.ReactNode =>
  <ChunkRows rows={question.maxChunks ?? 4} divisor={question.divisor} label={td("figure.boxes")} />;
