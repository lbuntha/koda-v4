import { useMemo, useRef, useState } from "react";
import { composeHints, isPractice, playCopy, SkillRound, useSkillRound, type RoundQuestion } from "../../kit";
import type { ActivityProps } from "../../types";
import { PIECES, PUZZLES, coverage, polygonFor, sameCoverage, type Placement, type Puzzle, type PuzzleId } from "../internal/geometry";
import { t } from "../internal/i18n";
import { solveFrom } from "../internal/solve";
import { raceOrder } from "../internal/race";
import { freshSeed } from "../internal/rng";
import { SETTINGS, hintOfferSeconds, snapReach, startsTurned } from "../internal/settings";
import { drawPuzzles, trayTurns, type PoolEntry, type Vary } from "../internal/variety";
import { TangramBoard } from "./TangramBoard";

interface Setup {
  /** A fixed list, played in order as authored. Lessons use `pool` instead. */
  puzzles?: PuzzleId[];
  /** Puzzles to draw from at random, each shown in a random way round. */
  pool?: PoolEntry[];
  questionsPerRound?: number;
  vary?: Vary;
  /** Only show ways round whose answer turns the parallelogram over. */
  flip?: boolean;
  /** Tray pieces start at random turns. */
  trayTurns?: "zero" | "random";
  seed?: string;
  guided?: boolean;
  practice?: boolean;
  tutorial?: boolean;
  starterPieces?: number;
}
interface Params extends Setup {
  question?: Setup;
}
interface TangramQuestion extends RoundQuestion {
  puzzle: Puzzle;
  startTurns?: Record<number, number>;
}

const DEFAULT_PUZZLES: PuzzleId[] = ["square"];
const pieceName = (piece: number) => t(`pieces.${PIECES[piece].name}`);

function roundPuzzles(setup: Setup, seed: string): Puzzle[] {
  if (setup.pool?.length) {
    return drawPuzzles({
      pool: setup.pool, count: setup.questionsPerRound ?? setup.pool.length, vary: setup.vary, flip: setup.flip, seed,
    });
  }
  return raceOrder(setup.puzzles?.length ? setup.puzzles : DEFAULT_PUZZLES, setup.seed).map((id) => PUZZLES[id]);
}

/** The puzzles a round with these params and this seed plays, in order. Tests replay a seeded round with it. */
export const tangramRound = (params: Params, seed: string) => roundPuzzles({ ...params, ...params.question }, seed);

function buildQuestion(puzzles: readonly Puzzle[], index: number, setup: Setup, seed: string, turned: boolean): TangramQuestion {
  const puzzle = puzzles[index - 1];
  return {
    id: `tangram-${puzzle.id}-${index}`,
    taskKind: puzzle.solution.length ? "compose_shape" : "design_shape",
    prompt: t("boardPrompt"),
    expected: puzzle.id,
    itemCount: puzzle.pieces.length,
    puzzle,
    startTurns: turned && !setup.tutorial ? trayTurns(puzzle, `${seed}:${index}`) : undefined,
  };
}

function hintFor(puzzle: Puzzle, placed: Placement[], guided: boolean, workItOut: boolean) {
  if (!puzzle.solution.length) return { lines: [t("connectHint")] };

  const opening = t(guided ? "hintEdges" : "hintSilhouette");
  const filled = placed.map((placement) => coverage(polygonFor(placement)));
  const openSlot = puzzle.solution.find((_, index) => !filled.some((cells) => sameCoverage(puzzle.slots[index], cells)));
  const offGuide = filled.some((cells) => !puzzle.slots.some((slot) => sameCoverage(cells, slot)));
  const next = offGuide ? workItOut ? solveFrom(puzzle, placed)?.[0] : undefined : openSlot;
  if (!next) return { lines: offGuide ? [opening, t("hintUndo")] : [] };

  const piece = offGuide ? next.piece : (
    puzzle.pieces.find((index) =>
      PIECES[index].shape === PIECES[next.piece].shape && !placed.some((placement) => placement.piece === index),
    ) ?? next.piece
  );
  const lines = composeHints(
    opening,
    t("hintNext", { piece: pieceName(piece) }),
    t(next.flipped ? "hintPlaceFlipped" : "hintPlace", { x: next.x + 1, y: next.y + 1, angle: next.turns * 90 }),
  );
  return { lines, placement: { pose: next, piece } };
}

export function TangramRound({ params, koda, lesson, onComplete }: ActivityProps<Params>) {
  const setup = { ...params, ...params.question };
  /* New puzzles every play; a given seed (a race or a preview) gives every device the same round. */
  const seed = useRef(setup.seed ?? freshSeed());
  const furthest = useRef(0);
  const drawn = useRef<{ seed: string; puzzles: Puzzle[] }>(undefined);
  const puzzlesFor = (key: string) => {
    if (drawn.current?.seed !== key) drawn.current = { seed: key, puzzles: roundPuzzles(setup, key) };
    return drawn.current.puzzles;
  };
  const total = setup.pool?.length
    ? setup.questionsPerRound ?? setup.pool.length
    : (setup.puzzles?.length ? setup.puzzles : DEFAULT_PUZZLES).length;
  const asked = useRef(new Map<number, TangramQuestion>());
  const nextQuestion = (index: number) => {
    if (index === 1 && furthest.current > 1) {
      if (!setup.seed) seed.current = freshSeed();
      asked.current = new Map();
    }
    furthest.current = Math.max(furthest.current, index);
    const known = asked.current.get(index);
    if (known) return known;
    const turned = startsTurned(koda.config.get("startTurns", SETTINGS.startTurns), setup.trayTurns);
    const question = buildQuestion(puzzlesFor(seed.current), index, setup, seed.current, turned);
    asked.current.set(index, question);
    return question;
  };
  const guided = setup.guided ?? true;
  const practising = isPractice(setup);
  const copy = playCopy(params);
  const [progress, setProgress] = useState<{ question: TangramQuestion; placed: Placement[]; misses: number }>();
  const round = useSkillRound({
    koda,
    totalQuestions: total,
    levelNumber: lesson?.levelNumber ?? 1,
    resumable: practising && !setup.seed,
    nextQuestion,
    onComplete,
  });
  const question = round.question as TangramQuestion;
  const starter = useMemo(
    () => question.puzzle.solution.slice(0, Math.max(0, Math.min(question.puzzle.solution.length - 1, setup.starterPieces ?? 0))),
    [question.puzzle, setup.starterPieces],
  );
  const placed = progress?.question === question ? progress.placed : starter;
  const misses = progress?.question === question ? progress.misses : 0;
  const save = (next: Placement[]) => setProgress({ question, placed: next, misses: 0 });
  const prompt = copy.audioPrompt || question.prompt || "";
  const speechEnabled = koda.config.isEnabled("audio_speech", true);
  const dragEnabled = koda.config.isEnabled("drag_place", true);
  const soundEnabled = koda.config.isEnabled("sound_chimes", true);
  const hapticEnabled = koda.config.isEnabled("haptic_feedback", true);
  const reach = snapReach(koda.config.get("snapHelp", SETTINGS.snapHelp));
  const offerHint = practising || setup.tutorial || round.hint.open
    ? undefined
    : hintOfferSeconds(koda.config.get("hintOffer", SETTINGS.hintOffer));
  const hint = useMemo(
    () => practising || setup.tutorial ? undefined : hintFor(question.puzzle, placed, guided, round.hint.open),
    [guided, placed, practising, question.puzzle, round.hint.open, setup.tutorial],
  );
  const cue = round.hint.open && round.hint.level >= 2 && hint?.placement
    ? { ...hint.placement, showSlot: round.hint.level >= 3 }
    : undefined;
  function complete() {
    if (soundEnabled && koda.sound.isEnabled()) koda.sound.play("success");
    if (hapticEnabled) koda.haptics.success();
    round.submit({ correct: true, given: question.puzzle.id, expected: question.expected, title: t("complete"), message: t("allFit") });
  }

  return (
    <SkillRound koda={koda} lesson={lesson} fallbackTitle="Tangram" round={round}
      totalQuestions={total} prompt={prompt} onExit={() => koda.ui.exit()}
      iconName="Shapes" iconTone="purple" contextTag={null} hints={hint?.lines} placementMisses={misses}
      onReadAloud={practising || !speechEnabled ? undefined : () => {
        round.useSupport("audio_replay");
        void koda.speech.say(prompt, { rate: koda.config.get("speechRate", 1) });
      }}>
      <TangramBoard key={question.id} puzzle={question.puzzle} translate={t} guided={guided} dragEnabled={dragEnabled} tutorial={Boolean(setup.tutorial)} locked={!!round.feedback}
        placed={placed} hint={cue} startTurns={question.startTurns} snapReach={reach} offerHintAfter={offerHint} starterPieces={starter.length} onUndo={() => save(placed.slice(0, -1))} onReset={() => save(starter)} onFinish={complete}
        onMiss={lesson?.loadGuidance && !practising ? () => setProgress({ question, placed, misses: misses + 1 }) : undefined}
        onPlace={(placement) => {
          const next = [...placed, placement];
          save(next);
          if (question.puzzle.solution.length && next.length === question.puzzle.pieces.length) {
            complete();
          } else {
            if (soundEnabled && koda.sound.isEnabled()) koda.sound.play("clink");
            if (hapticEnabled) koda.haptics.tap();
          }
        }} />
    </SkillRound>
  );
}
