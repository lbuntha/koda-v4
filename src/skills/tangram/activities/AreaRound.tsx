import { useRef, type CSSProperties } from "react";
import { SkillRound, isPractice, useSkillRound, type RoundQuestion } from "../../kit";
import type { ActivityProps } from "../../types";
import { drawTasks, type AreaId, type AreaQuestion as AreaArt } from "../internal/area";
import { freshSeed } from "../internal/rng";
import { PUZZLES, boardWindow, bounds, polygonFor, type Point, type PuzzleId } from "../internal/geometry";
import { t } from "../internal/i18n";
import { PieceArt, points } from "./PieceArt";
import "./tangram.css";

interface Setup {
  tasks?: AreaId[];
  questionsPerRound?: number;
  seed?: string;
  practice?: boolean;
}
interface AreaQuestion extends RoundQuestion {
  art: AreaArt;
}

/** Tangram's own area copy (its locales' `area` group), not the app catalog. */
const areaText = (key: string, vars?: Record<string, string | number>) => t(`area.${key}`, vars);

const smallTriangle: readonly Point[] = [[0, 0], [2, 0], [1, 1]];
const largeTriangle: readonly Point[] = [[0, 0], [4, 0], [2, 2]];

const largeUnits = [
  { piece: 3, x: 0, y: 0, turns: 0, flipped: false },
  { piece: 4, x: 2, y: 0, turns: 0, flipped: false },
  { piece: 3, x: 1, y: 0, turns: 2, flipped: false },
  { piece: 4, x: 1, y: 1, turns: 0, flipped: false },
];

function Figure({ label, id, size, filled = false, lit, large = false }: {
  label: string;
  id?: PuzzleId;
  size: number;
  filled?: boolean;
  /** Solution indexes drawn bright; the rest are dimmed. */
  lit?: readonly number[];
  large?: boolean;
}) {
  const puzzle = id ? PUZZLES[id] : undefined;
  const outline = puzzle?.outline ?? (large ? largeTriangle : smallTriangle);
  const { left, right, top, bottom } = bounds(outline);
  const frame = `${(left + right - size) / 2} ${(top + bottom - size) / 2} ${size} ${size}`;
  return (
    <figure className="min-w-0 rounded-2xl border border-line bg-surface px-2 py-2 text-center text-ink">
      <svg aria-hidden="true" viewBox={frame}
        className="mx-auto aspect-square w-full max-w-32">
        {puzzle
          ? <>
            <polygon points={points(puzzle.outline)} fill={lit ? "none" : "currentColor"}
              fillOpacity=".1" stroke="currentColor" strokeOpacity=".55" strokeWidth=".065" />
            {filled && puzzle.solution.map((placement, index) => (
              <g key={placement.piece} className="tangram-unit" style={{ "--tangram-i": index } as CSSProperties}
                opacity={lit && !lit.includes(index) ? ".23" : "1"}>
                <PieceArt piece={placement.piece} polygon={polygonFor(placement)} />
              </g>
            ))}
          </>
          : large && filled
            ? largeUnits.map((placement, index) => (
              <g key={index} className="tangram-unit" style={{ "--tangram-i": index } as CSSProperties}>
                <PieceArt piece={placement.piece} polygon={polygonFor(placement)} />
              </g>
            ))
            : <PieceArt piece={large ? 0 : 3} polygon={outline} />}
      </svg>
      <figcaption className="text-sm font-semibold">{label}</figcaption>
    </figure>
  );
}

export function AreaRound({ params, koda, onComplete, lesson }: ActivityProps<Setup & { question?: Setup }>) {
  const setup = { ...params, ...params.question };
  const tasks: readonly AreaId[] = setup.tasks?.length ? setup.tasks : ["mediumCount"];
  const total = setup.questionsPerRound ?? tasks.length;
  const practising = isPractice(setup);
  /* New sides and answer windows every play; a given seed gives every device the same round. */
  const seed = useRef(setup.seed ?? freshSeed());
  const furthest = useRef(0);
  const drawn = useRef<{ seed: string; questions: AreaArt[] }>(undefined);
  const round = useSkillRound({
    koda,
    totalQuestions: total,
    levelNumber: lesson?.levelNumber ?? 1,
    resumable: practising && !setup.seed,
    nextQuestion(index): AreaQuestion {
      if (index === 1 && furthest.current > 1 && !setup.seed) seed.current = freshSeed();
      furthest.current = Math.max(furthest.current, index);
      if (drawn.current?.seed !== seed.current) drawn.current = { seed: seed.current, questions: drawTasks(tasks, total, seed.current) };
      const art = drawn.current.questions[index - 1];
      return { id: `tangram-area-${art.kind}-${art.first ?? "large"}-${index}`, taskKind: `area_${art.kind}`, art, prompt: areaText(art.kind), expected: art.answer, itemCount: art.choices.length };
    },
    onComplete,
  });
  const { art, prompt = "" } = round.question as AreaQuestion;
  const compare = art.kind === "compare";
  const fraction = art.kind === "fraction";
  const size = art.large ? 5 : Math.max(
    boardWindow(PUZZLES[art.first!]).size,
    compare ? boardWindow(PUZZLES[art.second!]).size : 0,
  );
  /* The units show on a hint, and after every answer so the child sees why. */
  const showingUnits = (!practising && round.hint.open) || !!round.feedback;
  const choiceText = (choice: string) => compare ? areaText(choice) : choice;
  const hint = areaText(`hint.${art.kind}`);

  return (
    <SkillRound koda={koda} lesson={lesson} fallbackTitle="Tangram" round={round} totalQuestions={total}
      prompt={prompt} onExit={() => koda.ui.exit()} iconName="Shapes" iconTone="purple" contextTag={null}
      hints={practising ? [] : [hint]}
      onReadAloud={practising || !koda.config.isEnabled("audio_speech", true) ? undefined : () => {
        round.useSupport("audio_replay");
        void koda.speech.say(prompt, { rate: koda.config.get("speechRate", 1) });
      }}>
      <div key={round.question.id} className="tangram-area mx-auto grid w-full max-w-md gap-3">
        <div className={`grid gap-2 ${fraction ? "grid-cols-1" : "grid-cols-2"}`}>
          <Figure label={areaText(compare ? "left" : fraction ? "whole" : "target")}
            id={art.large ? undefined : art.first} large={art.large} size={size}
            filled={fraction || showingUnits} lit={fraction ? art.lit : undefined} />
          {!fraction && (compare
            ? <Figure label={areaText("right")} id={art.second} size={size} filled={showingUnits} />
            : <Figure label={areaText("unit")} size={size} />)}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {art.choices.map((choice) => (
            <button key={choice} type="button" disabled={!!round.feedback} onClick={() => {
              const correct = choice === art.answer;
              if (koda.config.isEnabled("sound_chimes", true) && koda.sound.isEnabled()) {
                koda.sound.play(correct ? "success" : "error");
              }
              if (koda.config.isEnabled("haptic_feedback", true)) {
                if (correct) koda.haptics.success();
                else koda.haptics.pulse("error");
              }
              round.submit({
                correct, given: choice, expected: art.answer,
                title: areaText(correct ? "correct" : "retry"),
                message: areaText(correct ? `explain.${art.kind}` : "tryAgain", { answer: choiceText(art.answer) }),
              });
            }} className="min-h-11 rounded-xl border border-line bg-surface px-1.5 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-violet-500">
              {choiceText(choice)}
            </button>
          ))}
        </div>
      </div>
    </SkillRound>
  );
}
