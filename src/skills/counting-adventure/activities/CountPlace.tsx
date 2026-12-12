import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ActivityProps } from "../../types";
import {
  HowToPlay,
  HowToPlayButton,
  SkillRound,
  composeHints,
  countInRange,
  guideSetup,
  isPractice,
  playChrome,
  playCopy,
  useGuide,
  useHowToPlay,
  useSkillRound,
  useSpokenFinish,
  type DemoPhase,
  type DemoStep,
  type RoundQuestion,
} from "../../kit";
import { numberWord } from "../../kit/number/words";
import { World3D } from "../../kit/world3d/World3D";
import type { Vec3 } from "../../kit/world3d/physics";
import { useT } from "../../../lib/i18n";
import { ta } from "../internal/i18n";
import { duckPondLayout } from "../internal/places/duckPondLayout";
import { buildDuckPond, type DuckPondHandle } from "../internal/places/duckPond";

export interface CountSetup {
  countRange?: [number, number];
  questionsPerRound?: number;
  practice?: boolean;
  mode?: "row";
  settleMs?: number;
}

export interface CountQuestion extends RoundQuestion {
  count: number;
  practice: boolean;
  layout: { swim: Vec3[]; bank: Vec3[] };
}

interface CountParams {
  place?: string;
  question?: CountSetup;
  [key: string]: unknown;
}

/** One Duck Pond question: how many ducks, and where each swims and lines up. Pure. */
export function buildQuestion(setup: CountSetup, index: number, random: () => number = Math.random): CountQuestion {
  const count = countInRange(setup.countRange, [3, 6], random);
  return {
    id: `duck-${index}-${count}-${Math.floor(random() * 1e6)}`,
    taskKind: "count_objects_row",
    prompt: ta("pond.prompt", { count }),
    expected: String(count),
    itemCount: count,
    count,
    practice: isPractice(setup),
    layout: duckPondLayout(count, random),
  };
}

/** The hint ladder: the lesson's tip, then the live count, then what a number on a duck means. */
export function countHints(question: CountQuestion, tapped: number, kidTip?: string): string[] {
  if (question.practice) return [];
  return composeHints(kidTip, ta("pond.hint.find", { count: tapped }), ta("pond.hint.show"));
}

const DEMO_DUCKS: readonly (readonly [number, number])[] = [[0.25, 0.55], [0.5, 0.4], [0.75, 0.6]];

const demoSteps = (): DemoStep[] => [
  { caption: ta("pond.demo.tap"), hand: [DEMO_DUCKS[0]] },
  { caption: ta("pond.demo.number"), hand: [DEMO_DUCKS[1]] },
  { caption: ta("pond.demo.row"), hand: [DEMO_DUCKS[2]] },
];

/** The demo's pond: three ducks, numbered as the hand reaches them. */
const DemoPond: React.FC<{ step: number; phase: DemoPhase }> = ({ step, phase }) => {
  const done = step + (phase === "result" ? 1 : 0);
  return (
    <div aria-hidden className="relative h-full w-full rounded-3xl bg-sky-200">
      {DEMO_DUCKS.map(([x, y], i) => (
        <div
          key={i}
          className="absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-2xl font-bold text-violet-700 shadow"
          style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
        >
          {i < done ? i + 1 : ""}
        </div>
      ))}
    </div>
  );
};

/**
 * Count in 3D: tap each duck once. The child counts; the game only confirms.
 * No total and no row appear until every duck has the child's number.
 */
export const CountPlace: React.FC<ActivityProps<CountParams>> = ({ params, koda, onComplete, lesson }) => {
  useT();
  const setup: CountSetup = { ...(params.question ?? {}) };
  const total = setup.questionsPerRound ?? 5;
  const copy = playCopy(params);
  const practising = isPractice(setup);
  const speaks = koda.config.isEnabled("audio_speech", true);
  const badges = koda.config.isEnabled("counting_badges", true);

  const [tapped, setTapped] = useState<string[]>([]);
  const [nudge, setNudge] = useState<string | null>(null);
  const [lined, setLined] = useState(false);
  const [is3d, setIs3d] = useState(false);
  const pond = useRef<DuckPondHandle | null>(null);
  const finishing = useSpokenFinish({ floorMs: setup.settleMs });
  const demo = useHowToPlay(`${koda.skillId}/duck-pond`, !practising);

  const round = useSkillRound({
    koda,
    resumable: practising,
    totalQuestions: total,
    levelNumber: lesson?.levelNumber ?? 1,
    intro: practising ? undefined : copy.audioPrompt,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    nextQuestion: useCallback((index: number) => buildQuestion(setup, index), [params]),
    onComplete,
  });
  const question = round.question as CountQuestion;

  const reset = useCallback(() => {
    finishing.cancel();
    setTapped([]);
    setNudge(null);
    setLined(false);
    pond.current?.clearCounts();
  }, [finishing]);
  useEffect(reset, [question.id, reset]);

  const hints = countHints(question, tapped.length, copy.kidTip);
  const guideCfg = guideSetup(params);
  const guide = useGuide({
    koda,
    hintPopup: true,
    enabled: !practising && (guideCfg.enabled ?? false) && koda.config.isEnabled("guide_coach", true),
    setup: guideCfg,
    questionId: question.id,
    rungs: hints,
    target: tapped.length < question.count ? tapped.length : -1,
    progress: tapped.length,
    done: tapped.length >= question.count,
    paused: Boolean(round.feedback) || Boolean(round.score),
    useSupport: round.useSupport,
  });

  const say = (line: string): Promise<void> =>
    speaks ? koda.speech.say(line, { rate: koda.config.get("speechRate", 1.0) }).catch(() => {}) : Promise.resolve();

  const finish = async (order: string[]) => {
    await pond.current?.lineUp(order);
    setLined(true);
    pond.current?.cheer();
    round.submit({
      correct: true,
      given: String(order.length),
      expected: String(question.count),
      title: ta("pond.counted", { count: question.count }),
      message: practising ? undefined : ta("pond.finished", { count: question.count }),
    });
  };

  const tap = (id: string) => {
    if (round.feedback || tapped.length >= question.count) return;
    if (tapped.includes(id)) {
      setNudge(ta("pond.already"));
      pond.current?.think();
      guide.stumbled();
      return;
    }
    const next = [...tapped, id];
    setTapped(next);
    setNudge(null);
    guide.moved();
    koda.haptics.tap();
    playChrome(koda, "pop");
    pond.current?.markCounted(id, next.length, badges);
    const spoken = say(numberWord(next.length));
    if (next.length === question.count) {
      playChrome(koda, "success");
      koda.haptics.success();
      finishing.after(spoken, () => void finish(next));
    }
  };

  const ids = useMemo(() => question.layout.swim.map((_, i) => `duck-${i}`), [question.layout]);
  const build = useMemo(() => buildDuckPond(question.layout), [question.layout]);
  const prompt = ta("pond.prompt", { count: question.count });

  /* The ducks as buttons: the whole game on the flat pond, and the screen-reader
     route over the 3D one. Order on screen is the swim position, not the count. */
  const duckButtons = (flat: boolean) =>
    ids.map((id, i) => {
      const n = tapped.indexOf(id) + 1;
      const p = question.layout.swim[i];
      return (
        <button
          key={id}
          type="button"
          aria-label={n ? ta("duck.counted", { n }) : ta("duck.label", { n: i + 1 })}
          onClick={() => tap(id)}
          className={
            flat
              ? "absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-md"
              : "sr-only"
          }
          style={flat ? { left: `${((p.x + 3.6) / 7.2) * 100}%`, top: `${((p.z + 1.6) / 3.6) * 100}%` } : undefined}
        >
          <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden>
            <ellipse cx="18" cy="25" rx="13" ry="9" fill="#fbfbf4" stroke="#d8d4c4" />
            <circle cx="27" cy="15" r="7" fill="#fbfbf4" stroke="#d8d4c4" />
            <path d="M33 14 l6 2 l-6 2 z" fill="#f08a3c" />
            <circle cx="29" cy="13" r="1.3" fill="#24203a" />
          </svg>
          {n > 0 && badges && (
            <span data-badge className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-violet-600 text-sm font-bold text-white">
              {n}
            </span>
          )}
        </button>
      );
    });

  const flatPond = (
    <div className="relative h-full w-full overflow-hidden rounded-3xl bg-sky-200" role="group" aria-label={ta("pond.scene", { count: question.count })}>
      <div className="absolute inset-x-0 top-0 h-[14%] bg-lime-300/70" />
      {lined && (
        <p className="absolute inset-x-0 top-1 text-center text-lg font-bold text-violet-800" role="status">
          {ta("pond.counted", { count: question.count })}
        </p>
      )}
      {duckButtons(true)}
    </div>
  );

  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={ta("pond.name")}
      round={round}
      totalQuestions={total}
      prompt={prompt}
      iconName="star"
      iconTone="cyan"
      hints={hints}
      nudge={nudge}
      guide={practising ? undefined : guide}
      guideMethod={copy.stepByStep}
      guideExample={{
        question: ta("pond.example.question"),
        steps: [{ text: ta("pond.example.step1") }, { text: ta("pond.example.step2") }, { text: ta("pond.example.step3") }],
        solution: ta("pond.example.solution"),
      }}
      onStartOver={!round.feedback && tapped.length > 0 ? reset : undefined}
      onExit={koda.ui.exit}
      onReadAloud={
        practising
          ? undefined
          : () => {
              round.useSupport("audio_replay");
              void say(prompt);
            }
      }
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
        <div className="relative aspect-[4/3] w-full">
          <World3D
            key={question.id}
            build={build}
            label={ta("pond.scene", { count: question.count })}
            fallback={flatPond}
            onReady={(handle) => {
              pond.current = handle;
              setIs3d(true);
            }}
            onPick={tap}
            onLost={() => {
              pond.current = null;
              setIs3d(false);
            }}
          />
          {is3d && <div className="sr-only">{duckButtons(false)}</div>}
        </div>
        {!practising && <HowToPlayButton onClick={demo.show} />}
      </div>
      {!practising && (
        <HowToPlay
          open={demo.open}
          steps={demoSteps()}
          scene={(step, phase) => <DemoPond step={step} phase={phase} />}
          onClose={demo.close}
          speak={(line) => void say(line)}
        />
      )}
    </SkillRound>
  );
};
