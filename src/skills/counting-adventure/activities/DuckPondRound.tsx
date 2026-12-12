import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  composeHints,
  countInRange,
  guideSetup,
  isPractice,
  playChrome,
  useGuide,
  useSpokenFinish,
  type DemoPhase,
  type DemoStep,
  type RoundQuestion,
} from "../../kit";
import { numberWord } from "../../kit/number/words";
import type { Vec3 } from "../../kit/world3d/physics";
import { spoken } from "../../kit/world3d/journey/JourneyIntro";
import { PlaceRound } from "../../kit/world3d/round/PlaceRound";
import { usePlaceRound } from "../../kit/world3d/round/usePlaceRound";
import { ta } from "../internal/i18n";
import { countingJourney } from "../internal/journeyStops";
import { duckPondLayout } from "../internal/places/duckPondLayout";
import { buildDuckPond, type DuckPondHandle } from "../internal/places/duckPond";
import type { CountActivityProps, CountSetup } from "./setup";

export interface CountQuestion extends RoundQuestion {
  count: number;
  practice: boolean;
  layout: { swim: Vec3[]; bank: Vec3[] };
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

/** How long the finished row stays in view before the result shows. */
const ROW_PAUSE_MS = 1800;

const DEMO_DUCKS: readonly (readonly [number, number])[] = [[0.25, 0.55], [0.5, 0.4], [0.75, 0.6]];

const demoSteps = (): DemoStep[] => [
  { caption: ta("pond.demo.tap"), hand: [DEMO_DUCKS[0]] },
  { caption: ta("pond.demo.number"), hand: [DEMO_DUCKS[1]] },
  { caption: ta("pond.demo.row"), hand: [DEMO_DUCKS[2]] },
];

/** The demo's pond: three ducks, numbered as the hand reaches them. */
const DemoPond: React.FC<{ step: number; phase: DemoPhase }> = ({ step, phase }) => {
  const done = step + (phase === "done" ? 1 : 0);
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
 * Duck Pond: tap each duck once. The child counts; the game only confirms.
 * No total and no row appear until every duck has the child's number.
 */
export const DuckPondRound: React.FC<CountActivityProps> = (activity) => {
  const { koda, params } = activity;
  const setup: CountSetup = { ...(params.question ?? {}) };
  const place = usePlaceRound<CountQuestion, DuckPondHandle>({
    activity,
    totalQuestions: setup.questionsPerRound ?? 5,
    nextQuestion: (index) => buildQuestion(setup, index),
    demoKey: "duck-pond",
  });
  const { round, question, practising, nudger, scene, say, started, is3d, verdict, copy } = place;
  const badges = koda.config.isEnabled("counting_badges", true);
  const [tapped, setTapped] = useState<string[]>([]);
  const [lined, setLined] = useState(false);
  const finishing = useSpokenFinish({ floorMs: setup.settleMs });

  const reset = useCallback(() => {
    finishing.cancel();
    setTapped([]);
    nudger.clear();
    setLined(false);
    scene.current?.clearCounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const finish = async (order: string[]) => {
    const handle = scene.current;
    // After the last number has been said, so the chime is not over the word.
    playChrome(koda, "success");
    await handle?.lineUp(order);
    setLined(true);
    handle?.cheer();
    /* Let the child see the row and hear the total before the popup covers it. */
    if (handle) {
      await Promise.all([spoken(say(ta("pond.counted", { count: question.count }))), new Promise((resolve) => window.setTimeout(resolve, ROW_PAUSE_MS))]);
      if (scene.current !== handle) return;
    }
    round.submit({
      correct: true,
      given: String(order.length),
      expected: String(question.count),
      title: ta("pond.counted", { count: question.count }),
      message: practising ? undefined : ta("pond.finished", { count: question.count }),
    });
  };

  const tap = (id: string) => {
    if (!started || round.feedback || tapped.length >= question.count) return;
    if (tapped.includes(id)) {
      nudger.nudge(ta("pond.already"));
      scene.current?.think();
      guide.stumbled();
      return;
    }
    const next = [...tapped, id];
    setTapped(next);
    nudger.clear();
    guide.moved();
    koda.haptics.tap();
    playChrome(koda, "pop");
    scene.current?.markCounted(id, next.length, badges);
    const lastWord = say(numberWord(next.length));
    if (next.length === question.count) {
      koda.haptics.success();
      finishing.after(lastWord, () => void finish(next));
    }
  };

  const stops = useMemo(countingJourney, []);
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
    <PlaceRound
      place={place}
      t={ta}
      name={ta("pond.name")}
      from={ta("pond.from")}
      prompt={prompt}
      sceneLabel={ta("pond.scene", { count: question.count })}
      build={build}
      flat={flatPond}
      controls={duckButtons(false)}
      onPick={tap}
      hints={hints}
      guide={guide}
      example={{
        question: ta("pond.example.question"),
        steps: [{ text: ta("pond.example.step1") }, { text: ta("pond.example.step2") }, { text: ta("pond.example.step3") }],
        solution: ta("pond.example.solution"),
      }}
      onStartOver={!round.feedback && tapped.length > 0 ? reset : undefined}
      demoSteps={demoSteps()}
      demoScene={(step, phase) => <DemoPond step={step} phase={phase} />}
      stops={stops}
      lessonId="count-in-a-row"
    >
      {lined && is3d && !verdict && (
        <p className="pointer-events-none absolute inset-x-0 top-4 text-center text-4xl font-extrabold text-white drop-shadow-[0_2px_6px_rgba(40,20,90,0.6)]" role="status">
          {ta("pond.counted", { count: question.count })}
        </p>
      )}
    </PlaceRound>
  );
};
