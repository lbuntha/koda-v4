import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ActivityProps } from "../../types";
import {
  HowToPlay,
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
import { Maximize2, Minimize2, Volume2 } from "lucide-react";
import { useT } from "../../../lib/i18n";
import { ta } from "../internal/i18n";
import { JourneyIntro } from "../../kit/world3d/journey/JourneyIntro";
import { countingJourney } from "../internal/journeyStops";
import { useNudge } from "../../kit/world3d/useNudge";
import { useStageFullscreen } from "../../kit/world3d/useStageFullscreen";
import { VerdictControls } from "../../kit/world3d/VerdictControls";
import type { Verdict3D } from "../../kit/world3d/effects/verdict";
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
 * Count in 3D: tap each duck once. The child counts; the game only confirms.
 * No total and no row appear until every duck has the child's number.
 */
export const CountPlace: React.FC<ActivityProps<CountParams>> = ({ params, koda, onComplete, lesson }) => {
  const { t } = useT();
  const setup: CountSetup = { ...(params.question ?? {}) };
  const total = setup.questionsPerRound ?? 5;
  const copy = playCopy(params);
  const practising = isPractice(setup);
  const speaks = koda.config.isEnabled("audio_speech", true);
  const badges = koda.config.isEnabled("counting_badges", true);

  const [tapped, setTapped] = useState<string[]>([]);
  const nudger = useNudge();
  const nudge = nudger.text;
  const [lined, setLined] = useState(false);
  const [is3d, setIs3d] = useState(false);
  /* Right / try again is shown in the scene (3D board, star, confetti). */
  const [verdict, setVerdict] = useState<Verdict3D | null>(null);
  const pond = useRef<DuckPondHandle | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  /* Real fullscreen where the phone allows it; on iPhone the stage fills the screen itself. */
  const { full, filling, toggle: toggleFull } = useStageFullscreen(stage);
  const finishing = useSpokenFinish({ floorMs: setup.settleMs });
  const demo = useHowToPlay(`${koda.skillId}/duck-pond`, false);

  const round = useSkillRound({
    koda,
    resumable: practising,
    totalQuestions: total,
    levelNumber: lesson?.levelNumber ?? 1,
    // Koda says the lesson's instruction on the start screen instead.
    intro: undefined,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    nextQuestion: useCallback((index: number) => buildQuestion(setup, index), [params]),
    onComplete,
  });
  const question = round.question as CountQuestion;

  const reset = useCallback(() => {
    finishing.cancel();
    setTapped([]);
    nudger.clear();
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

  /*
   * Every spoken line comes out of Koda: the mouth moves while it plays and a
   * speech bubble shows the words, so a child sees who is talking.
   */
  const [bubble, setBubble] = useState<string | null>(null);
  // A new question starts with a clean slate: no words left over from the last one.
  useEffect(() => setBubble(null), [question.id]);
  const lineSeq = useRef(0);
  const talking = useRef(false);
  const say = (line: string): Promise<void> => {
    if (!speaks) return Promise.resolve();
    const mine = ++lineSeq.current;
    setBubble(line);
    // Even if the voice never reports its end, the bubble goes after a while.
    window.setTimeout(() => lineSeq.current === mine && setBubble(null), 2200 + line.length * 60);
    talking.current = true;
    pond.current?.talk(true);
    return koda.speech
      .say(line, { rate: koda.config.get("speechRate", 1.0) })
      .catch(() => {})
      .finally(() => {
        if (lineSeq.current !== mine) return;
        talking.current = false;
        pond.current?.talk(false);
        window.setTimeout(() => lineSeq.current === mine && setBubble(null), 500);
      });
  };

  /* The start screen: what this lesson is and how to play, said by Koda, then Start. */
  const [started, setStarted] = useState(false);
  const introduce = () => void say(copy.audioPrompt ?? prompt);
  /* The way in (map, trail, gate puzzle) comes first; the place loads after it. */
  const [arrived, setArrived] = useState(false);
  const journeyStops = useMemo(countingJourney, []);
  const [lessonStars, setLessonStars] = useState<Readonly<Record<string, number>>>();
  useEffect(() => {
    void koda.progress.snapshot().then((snap) => setLessonStars(snap.lessonStars)).catch(() => {});
  }, [koda]);
  // Said once as the start screen opens.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (arrived) introduce();
  }, [arrived]);

  const finish = async (order: string[]) => {
    const handle = pond.current;
    await handle?.lineUp(order);
    setLined(true);
    handle?.cheer();
    /* Let the child see the row and hear the total before the popup covers it. */
    if (handle) {
      void say(ta("pond.counted", { count: question.count }));
      await new Promise((resolve) => window.setTimeout(resolve, ROW_PAUSE_MS));
      if (pond.current !== handle) return;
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
      pond.current?.think();
      guide.stumbled();
      return;
    }
    const next = [...tapped, id];
    setTapped(next);
    nudger.clear();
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
      feedbackView={is3d ? (view) => <VerdictControls view={view} stage={stage.current} onVerdict={setVerdict} /> : undefined}
      koda={koda}
      lesson={lesson}
      fallbackTitle={ta("pond.name")}
      round={round}
      totalQuestions={total}
      prompt={arrived ? prompt : ta("journey.map")}
      iconName="star"
      iconTone="cyan"
      hints={hints}
      nudge={is3d ? null : nudge}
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
      <div className="flex w-full flex-col gap-3">
        <div
          ref={stage}
          className={
            filling
              ? "fixed inset-0 z-[200] h-[100dvh] w-screen bg-sky-200"
              : full
              ? "relative h-full w-full bg-sky-200"
              : "relative isolate w-full overflow-hidden rounded-3xl aspect-[4/5] max-h-[calc(100dvh-180px)] sm:aspect-auto sm:h-[calc(100dvh-210px)] sm:min-h-[340px] sm:max-h-[860px]"
          }
        >
          {!arrived && (
            <JourneyIntro
              koda={koda}
              stops={journeyStops}
              t={ta}
              lessonId={lesson?.id ?? "count-in-a-row"}
              practice={practising}
              say={say}
              lessonStars={lessonStars}
              onArrive={() => setArrived(true)}
            />
          )}
          {arrived && <World3D
            key={question.id}
            verdict={verdict}
            speech={
              nudger.speech ??
              (bubble && started
                  ? { key: `say-${lineSeq.current}`, tone: "say", text: bubble }
                  : null)
            }
            build={build}
            label={ta("pond.scene", { count: question.count })}
            fallback={flatPond}
            loading={
              <div className="flex h-full w-full items-center justify-center rounded-3xl bg-gradient-to-b from-sky-200 to-emerald-200">
                <span className="h-10 w-10 animate-spin rounded-full border-4 border-white border-t-violet-600" aria-label={ta("pond.name")} />
              </div>
            }
            onReady={(handle) => {
              pond.current = handle;
              handle.talk(talking.current);
              setIs3d(true);
            }}
            onPick={tap}
            onLost={() => {
              pond.current = null;
              setIs3d(false);
            }}
          />}
          {is3d && <div className="sr-only">{duckButtons(false)}</div>}
          {is3d && nudge && (
            <p className="sr-only" role="status">
              {nudger.title}. {nudge}
            </p>
          )}
          {arrived && !started && (
            <div className="absolute inset-0 flex items-end justify-center bg-gradient-to-t from-ink-900/45 via-transparent to-transparent p-3 sm:items-center">
              <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl" role="dialog" aria-label={lesson?.title ?? ta("pond.name")}>
                <p className="text-xs font-bold uppercase tracking-wider text-violet-600">{ta("pond.name")} · {ta("pond.from")}</p>
                <h2 className="mt-1 text-2xl font-extrabold text-ink-900">{copy.targetObjective ?? prompt}</h2>
                {bubble && <p className="mt-2 rounded-2xl bg-violet-50 px-3 py-2 text-base font-semibold text-violet-800">{bubble}</p>}
                <ol className="mt-3 space-y-2">
                  {(copy.stepByStep ?? []).map((line, i) => (
                    <li key={i} className="flex items-start gap-3 text-base text-ink-800">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-600 text-sm font-bold text-white">{i + 1}</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ol>
                {!practising && (
                  <button type="button" onClick={demo.show} className="mt-3 text-sm font-bold text-violet-700 underline underline-offset-4">
                    {ta("start.how")}
                  </button>
                )}
                <div className="mt-4 flex gap-2">
                  {speaks && (
                    <button type="button" onClick={introduce} aria-label={ta("start.listen")} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                      <Volume2 className="h-6 w-6" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setStarted(true);
                      void say(prompt);
                    }}
                    className="h-12 flex-1 rounded-2xl bg-violet-600 text-lg font-extrabold text-white shadow-md active:scale-[0.98]"
                  >
                    {ta("start.go")}
                  </button>
                </div>
              </div>
            </div>
          )}
          {lined && is3d && !verdict && (
            <p className="pointer-events-none absolute inset-x-0 top-4 text-center text-4xl font-extrabold text-white drop-shadow-[0_2px_6px_rgba(40,20,90,0.6)]" role="status">
              {ta("pond.counted", { count: question.count })}
            </p>
          )}
          <button
            type="button"
            onClick={toggleFull}
            aria-label={full ? t("round.exitFullscreen") : t("round.fullscreen")}
            className="absolute left-3 top-3 z-30 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-ink-900 shadow-md"
            style={filling ? { top: "calc(0.75rem + env(safe-area-inset-top))" } : undefined}
          >
            {full ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
          </button>
        </div>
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
