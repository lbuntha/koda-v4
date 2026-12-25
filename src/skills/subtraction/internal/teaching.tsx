import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  useTogether, TogetherCue, TOGETHER_RING, TOGETHER_WAITING, SPRING, type UseTogetherOptions,
} from "../../kit";
import type { ActivityProps } from "../../types";
import { themeSystem } from "../../../lib/themeSystem";
import { answerTo, liveExpression, subtractionExample } from "./examples";
import { ts } from "./i18n";
import { speechRate } from "./data/subtractionChrome";
import { chime } from "./data/subtractionSound";
import { BLOCK_SIZES } from "./data/subtractionLayout";
import { DIFFERENCE, REMOVED_PART, WHOLE } from "./data/subtractionPalette";
import { numberWord, type Digits, type Place } from "./data/subtractionNumbers";
import { walkFor, walkLength, type Walk, type WalkExtra } from "./walk";

interface TeachingOptions {
  mode: string;
  /** The numbers the question states, in the order `examples.ts` uses. */
  values: number[];
  questionId: string;
  practising: boolean;
  koda: ActivityProps["koda"];
  useSupport: UseTogetherOptions["useSupport"];
  /** The lesson's own tip: the clue a wrong answer gives. */
  kidTip?: string;
  extra?: WalkExtra;
  /** Put the activity's board back so the child does the method alone. */
  onReturn?: () => void;
}

/**
 * All the teaching one Subtraction activity needs, from its mode and numbers.
 *
 * A wrong answer gets a clue, the question again with the unknown still "?",
 * and an example on other numbers. A second one offers the method on the
 * child's own numbers. None of them ever says or shows the answer: finding it
 * is the part that teaches.
 */
export function useSubtractionTeaching({
  mode, values, questionId, practising, koda, useSupport, kidTip, extra, onReturn,
}: TeachingOptions) {
  const example = practising ? undefined : subtractionExample(mode, undefined, values);
  const steps = example?.steps ?? [];
  const walk = practising ? undefined : walkFor(mode, values, extra);
  const answer = answerTo(mode, values);
  const [returned, setReturned] = useState(false);
  useEffect(() => setReturned(false), [questionId]);

  const speak = (text?: string) => {
    if (!text || !koda.config.isEnabled("guide_voice", true) || !koda.config.isEnabled("audio_speech", true)) return;
    return koda.speech.say(text, speechRate(koda));
  };
  const total = walk ? walkLength(walk) : 0;
  const together = useTogether({
    questionId,
    useSupport,
    order: Array.from({ length: total }, (_, i) => i),
    sayStart: () => speak(steps[0]?.text),
    sayStep: (n) => {
      if (!walk) return;
      const counted = walk.kind === "objects" || walk.kind === "pairs" ? n
        : walk.kind === "line" ? landingAfter(walk, n) : undefined;
      if (counted === undefined) return n === 1 && total > 1 ? speak(steps[1]?.text) : undefined;
      // Counting what is taken can pass the answer's own number, and the last
      // landing can be it. Koda leaves that one for the child to say.
      const hopsUp = walk.kind === "line" && walk.find === "jumps";
      return counted === answer && !hopsUp ? undefined : speak(numberWord(counted));
    },
    sayDone: () => speak(steps[2]?.text),
    onStep: () => { chime(koda, "moved"); koda.haptics.tap(); },
  });

  const start = () => { setReturned(false); together.start(); };
  const finish = () => { onReturn?.(); setReturned(true); };
  const walking = Boolean(walk) && together.active && !returned;
  const made = together.counted.length;
  const at = together.done ? 2 : made > 0 ? 1 : 0;

  return {
    example,
    retry: kidTip ?? steps[0]?.text,
    /** The hint ladder with the last rung teaching the method, not giving the answer. */
    rungs: (hints: string[], attempt: number): string[] =>
      !example ? hints : attempt > 1 ? steps.map((step) => step.text) : [...hints.slice(0, 2), steps[2].text],
    retryVisual: example && <div className="mt-3 text-center text-ink">
      <p className="text-2xl font-black tabular-nums" dir="ltr">{liveExpression(mode, values)}</p>
    </div>,
    together: walk && { start },
    walkthrough: walk && walking && <section className="space-y-4 py-4 text-center text-ink" data-testid="walkthrough">
      <p className="text-2xl font-black tabular-nums" dir="ltr">{liveExpression(mode, values)}</p>
      <p className="text-lg font-bold" aria-live="polite">{steps[at]?.text}</p>
      {!together.done && <TogetherCue />}
      <div dir="ltr"><Scene walk={walk} made={made} onTap={() => together.tap(together.glowing)} /></div>
      {together.done && <>
        <p className={`text-base font-bold ${DIFFERENCE.text}`}>{ts(walk.kind === "cards" && walk.choose ? "walk.choose" : TASK[walk.kind === "line" ? walk.find : walk.kind])}</p>
        <button type="button" onClick={finish} className={themeSystem.button("primary", "lg")}>{ts("worked.return")}</button>
      </>}
    </section>,
  };
}

/** What is still the child's to work out once every step is tapped. */
const TASK = {
  objects: "walk.countLeft",
  blocks: "walk.countLeft",
  pairs: "walk.countUnmatched",
  landing: "walk.landing",
  jumps: "walk.jumps",
  cards: "walk.cards",
} as const;

const landingAfter = (walk: Extract<Walk, { kind: "line" }>, jumps: number): number =>
  walk.jumps.slice(0, jumps).reduce((sum, jump) => sum + jump, walk.from);

const Scene: React.FC<{ walk: Walk; made: number; onTap: () => void }> = ({ walk, made, onTap }) => {
  switch (walk.kind) {
    case "objects": return <ObjectScene walk={walk} made={made} onTap={onTap} />;
    case "pairs": return <PairScene walk={walk} made={made} onTap={onTap} />;
    case "line": return <LineScene walk={walk} made={made} onTap={onTap} />;
    case "blocks": return <BlockScene walk={walk} made={made} onTap={onTap} />;
    case "cards": return <CardScene cards={walk.cards} made={made} onTap={onTap} />;
  }
};

const CELL = "grid h-12 w-12 place-items-center rounded-2xl";

/** Taken from the end, so what stays keeps its rows of five. */
const ObjectScene: React.FC<{ walk: Extract<Walk, { kind: "objects" }>; made: number; onTap: () => void }> = ({ walk, made, onTap }) => {
  const { total, take, look } = walk;
  const cell = (i: number) => {
    const turn = total - 1 - i;
    const gone = turn < made;
    const next = turn === made && made < take;
    const shape = look === "fingers"
      ? `w-8 rounded-t-full ${gone ? "h-5 self-end" : "h-11"}`
      : "h-9 w-9 rounded-full";
    const face = <span className={`grid place-items-center text-sm font-black ${shape} ${gone ? `${REMOVED_PART.soft} ${REMOVED_PART.text} line-through` : WHOLE.solid}`}>{gone ? turn + 1 : ""}</span>;
    return next
      ? <button key={i} type="button" onClick={onTap} aria-label={ts("walk.cross", { n: turn + 1 })} className={`${CELL} ${TOGETHER_RING}`}>{face}</button>
      : <span key={i} className={`${CELL} ${look === "frame" ? "border-2 border-line bg-surface" : ""}`}>{face}</span>;
  };
  const cells = Array.from({ length: total }, (_, i) => cell(i));
  const grid = (items: React.ReactNode[], key: string) => <div key={key} className="mx-auto grid w-fit grid-cols-5 gap-1.5">{items}</div>;
  if (look === "rows") return <div className="space-y-3">{grid(cells.slice(0, total - take), "stay")}<hr className="mx-auto w-48 border-line" />{grid(cells.slice(total - take), "go")}</div>;
  const empty = look === "frame" ? Array.from({ length: (walk.size ?? 10) - total }, (_, i) =>
    <span key={`empty-${i}`} className={`${CELL} border-2 border-line bg-surface`} />) : [];
  return grid([...cells, ...empty], "all");
};

const PairScene: React.FC<{ walk: Extract<Walk, { kind: "pairs" }>; made: number; onTap: () => void }> = ({ walk, made, onTap }) => (
  <div className="flex flex-wrap justify-center gap-1.5">
    {Array.from({ length: walk.larger }, (_, i) => {
      const partner = i < walk.smaller;
      const paired = i < made;
      const body = <>
        <span className={`h-9 w-9 rounded-full ${WHOLE.solid} ${paired ? "opacity-45" : ""}`} />
        <span className={`h-5 w-1 rounded-full ${paired ? "bg-ink/50" : "bg-transparent"}`} />
        <span className={`h-9 w-9 rounded-full ${partner ? `bg-sky-500 ${paired ? "opacity-45" : ""}` : "border-2 border-dashed border-line"}`} />
      </>;
      const box = "flex w-12 flex-col items-center gap-1 rounded-2xl py-1.5";
      return i === made && partner
        ? <button key={i} type="button" onClick={onTap} aria-label={ts("walk.pair", { n: i + 1 })} className={`${box} ${TOGETHER_RING}`}>{body}</button>
        : <span key={i} className={box}>{body}</span>;
    })}
  </div>
);

/** The line reads as a row of landings, so ten hops still fit a phone. */
const LineScene: React.FC<{ walk: Extract<Walk, { kind: "line" }>; made: number; onTap: () => void }> = ({ walk, made, onTap }) => {
  const { jumps, find } = walk;
  // Unit hops towards a gap stay unnumbered: counting them is the question.
  const plain = find === "jumps" && jumps.every((jump) => jump === 1);
  const sign = (jump: number) => `${jump < 0 ? "−" : "+"}${Math.abs(jump)}`;
  const stop = "grid min-h-12 min-w-12 place-items-center rounded-2xl border-2 px-2 text-xl font-black tabular-nums";
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-center gap-1.5">
      <span className={`${stop} ${WHOLE.soft} ${WHOLE.border} ${WHOLE.text}`}>{walk.from}</span>
      {jumps.slice(0, made).map((jump, i) => <motion.span key={i} className="flex items-end gap-1.5"
        initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.enter}>
        <span className={`flex min-w-7 flex-col items-center pb-1 text-base font-black ${jump < 0 ? REMOVED_PART.text : "text-sky-700 dark:text-sky-400"}`}>
          {!plain && sign(jump)}<span aria-hidden="true">{jump < 0 ? "↶" : "↷"}</span>
        </span>
        <span className={`${stop} ${DIFFERENCE.soft} ${DIFFERENCE.border} ${DIFFERENCE.text}`}>
          {find === "landing" && i === jumps.length - 1 ? "?" : landingAfter(walk, i + 1)}
        </span>
      </motion.span>)}
    </div>
    {made < jumps.length && <button type="button" onClick={onTap}
      aria-label={ts(jumps[made] < 0 ? "line.jumpBack" : "line.jumpForward", { n: Math.abs(jumps[made]) })}
      className={`min-h-14 min-w-20 rounded-2xl bg-violet-600 px-5 text-2xl font-black text-white ${TOGETHER_RING}`}>{sign(jumps[made])}</button>}
  </div>;
};

const PLACES: Place[] = ["hundreds", "tens", "ones"];

const BlockScene: React.FC<{ walk: Extract<Walk, { kind: "blocks" }>; made: number; onTap: () => void }> = ({ walk, made, onTap }) => {
  const held: Digits = { ...walk.start };
  for (const { move, place, count } of walk.moves.slice(0, made)) {
    held[place] -= count;
    if (move === "break") held[place === "hundreds" ? "tens" : "ones"] += 10;
  }
  const size = BLOCK_SIZES.dense;
  const shape = { hundreds: size.flat, tens: size.rod, ones: size.unit };
  const next = walk.moves[made];
  return <div className="space-y-4">
    <div className="flex min-h-20 flex-wrap items-end justify-center gap-4" role="img"
      aria-label={ts("blocks.hHolds", { hundreds: held.hundreds, tens: held.tens, ones: held.ones })}>
      {PLACES.filter((place) => held[place] > 0).map((place) => <span key={place} className={`flex flex-wrap items-end justify-center gap-1 ${place === "ones" ? "max-w-24" : ""}`}>
        {Array.from({ length: held[place] }, (_, i) => <motion.span key={i} initial={{ scale: 0.6 }} animate={{ scale: 1 }} transition={SPRING.enter}
          className={`${shape[place]} rounded-[3px] border ${WHOLE.border} ${WHOLE.solid}`} />)}
      </span>)}
    </div>
    {next && <button type="button" onClick={onTap} className={`min-h-14 rounded-2xl bg-violet-600 px-5 py-2 text-base font-black text-white ${TOGETHER_RING}`}>
      {next.move === "break" ? ts(next.place === "tens" ? "blocks.breakTen" : "blocks.breakHundred")
        : ts("walk.take", { n: next.count, blocks: ts(`blocks.name.${next.place}.${next.count === 1 ? "one" : "many"}`) })}
    </button>}
  </div>;
};

const CardScene: React.FC<{ cards: string[]; made: number; onTap: () => void }> = ({ cards, made, onTap }) => (
  <div className="mx-auto flex max-w-sm flex-col gap-2.5">
    {cards.map((card, i) => i === made
      ? <button key={i} type="button" onClick={onTap} className={`min-h-14 rounded-2xl bg-violet-600 px-4 py-2 text-base font-black text-white ${TOGETHER_RING}`}>{ts("walk.next")}</button>
      : i < made
        ? <motion.span key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.enter}
          className={`grid min-h-14 place-items-center rounded-2xl border-2 px-3 text-xl font-black tabular-nums ${WHOLE.soft} ${WHOLE.border} ${WHOLE.text}`}>{card}</motion.span>
        : <span key={i} aria-hidden="true" className={`min-h-14 rounded-2xl border-2 border-dashed border-line ${TOGETHER_WAITING}`} />)}
  </div>
);
