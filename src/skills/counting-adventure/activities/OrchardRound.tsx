import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { composeHints, guideSetup, isPractice, playChrome, useGuide, type DemoPhase, type DemoStep, type RoundQuestion } from "../../kit";
import { numberWord } from "../../kit/number/words";
import { spoken } from "../../kit/world3d/journey/JourneyIntro";
import { PlaceRound } from "../../kit/world3d/round/PlaceRound";
import { usePlaceRound } from "../../kit/world3d/round/usePlaceRound";
import { ta } from "../internal/i18n";
import { countingJourney } from "../internal/journeyStops";
import { buildOrchard, type OrchardHandle } from "../internal/places/orchard";
import { answerChoices, orchardLayout, type OrchardLayout } from "../internal/places/orchardLayout";
import type { CountActivityProps, CountSetup, OrchardStep } from "./setup";

export interface OrchardQuestion extends RoundQuestion {
  count: number;
  practice: boolean;
  step: OrchardStep;
  layout: OrchardLayout;
  choices: number[];
}

const DEFAULT_STEP: OrchardStep = { count: [5, 6], trees: 1, numbers: true };

/** Orchard question n (1-based): how many mangoes, on how many trees, with how much help. Pure. */
export function buildOrchardQuestion(setup: CountSetup, index: number, random: () => number = Math.random): OrchardQuestion {
  const steps = setup.steps?.length ? setup.steps : [DEFAULT_STEP];
  const step = steps[Math.min(index, steps.length) - 1];
  const [low, high] = step.count;
  const count = low + Math.floor(random() * (high - low + 1));
  return {
    id: `orchard-${index}-${count}-${Math.floor(random() * 1e6)}`,
    taskKind: "count_objects_scattered",
    prompt: ta("orchard.ask"),
    expected: String(count),
    itemCount: count,
    count,
    practice: isPractice(setup),
    step,
    layout: orchardLayout(count, step.trees, step.hidden ?? 0, random),
    choices: answerChoices(count, random),
  };
}

/** Help for where the child is: finding every mango, or saying how many. Never the number itself. */
export function orchardHints(question: OrchardQuestion, asking: boolean, kidTip?: string): string[] {
  if (question.practice) return [];
  return asking
    ? composeHints(ta("orchard.hint.last"), ta("orchard.hint.again"))
    : composeHints(kidTip, ta("orchard.hint.look"), ta("orchard.hint.shake"));
}

/** pick = on the trees; ask = basket covered, how many?; busy = the scene is showing something. */
type Phase = "pick" | "ask" | "busy";

/** How long the finished row stays in view before the result shows. */
const ROW_PAUSE_MS = 1800;
/** Waiting for a voice line never holds the game longer than this. */
const VOICE_LIMIT_MS = 1600;

const demoSteps = (): DemoStep[] => [
  { caption: ta("orchard.demo.pick"), hand: [[0.35, 0.3]] },
  { caption: ta("orchard.demo.done"), hand: [[0.5, 0.85]] },
  { caption: ta("orchard.demo.answer"), hand: [[0.5, 0.65]] },
];

/** The demo: two mangoes picked into a basket, then the number. */
const DemoOrchard: React.FC<{ step: number; phase: DemoPhase }> = ({ step, phase }) => {
  const picked = step > 0 || phase === "done";
  return (
    <div aria-hidden className="relative h-full w-full overflow-hidden rounded-3xl bg-sky-200">
      <div className="absolute left-1/4 top-[8%] h-[45%] w-1/2 rounded-full bg-emerald-600" />
      {[0.35, 0.6].map((x, i) => (
        <MangoPicture
          key={x}
          className="absolute h-10 w-10 -translate-x-1/2 -translate-y-1/2 transition-all duration-500"
          style={picked && (i === 0 || step > 0) ? { left: `${46 + i * 8}%`, top: "62%" } : { left: `${x * 100}%`, top: "30%" }}
        />
      ))}
      <div className="absolute left-1/2 top-[70%] h-[22%] w-[30%] -translate-x-1/2 -translate-y-1/2 rounded-b-3xl rounded-t-md bg-orange-800/70 text-center text-3xl font-extrabold leading-[2] text-white">
        {step === 2 ? 2 : ""}
      </div>
    </div>
  );
};

const MangoPicture: React.FC<{ className?: string; style?: React.CSSProperties }> = (props) => (
  <svg viewBox="0 0 40 40" aria-hidden {...props}>
    <path d="M20 8 q1 -5 4 -6" stroke="#6b4a2d" strokeWidth="2" fill="none" />
    <path d="M22 6 q8 -5 12 0 q-6 5 -12 0z" fill="#63ad4c" />
    <ellipse cx="20" cy="23" rx="12" ry="14" fill="#f2785c" />
    <ellipse cx="23" cy="20" rx="7" ry="9" fill="#ea5f86" opacity="0.7" />
  </svg>
);

/**
 * Orchard: pick every mango, then say how many. The child decides when they
 * have them all and gives the number; the game only confirms. A picked mango
 * leaves the tree, which is the trick this lesson teaches: move what you counted.
 */
export const OrchardRound: React.FC<CountActivityProps> = (activity) => {
  const { koda, params } = activity;
  const setup: CountSetup = { ...(params.question ?? {}) };
  const place = usePlaceRound<OrchardQuestion, OrchardHandle>({
    activity,
    totalQuestions: setup.questionsPerRound ?? 5,
    nextQuestion: (index) => buildOrchardQuestion(setup, index),
    demoKey: "orchard",
  });
  const { round, question, practising, nudger, scene, say, started, copy, is3d } = place;
  const numbers = !practising && Boolean(question.step.numbers) && koda.config.isEnabled("counting_badges", true);
  const [picked, setPicked] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>("pick");
  const [lined, setLined] = useState(false);
  /** This try: a new question, Start over or leaving makes the old one's late steps stop. */
  const turn = useRef(0);
  const ids = useMemo(() => question.layout.mangoes.map((_, i) => `mango-${i}`), [question.layout]);

  const reset = useCallback(() => {
    turn.current += 1;
    setPicked([]);
    setPhase("pick");
    setLined(false);
    nudger.clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    reset();
    return () => void (turn.current += 1);
  }, [question.id, reset]);

  /* What is new in this question, said as it opens. The first one opens with Start. */
  const opening = question.step.silent ? ta("orchard.yourTurn") : question.step.hidden ? ta("orchard.hiding") : null;
  useEffect(() => {
    if (started && round.index > 1 && opening && !practising) void say(opening);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const asking = phase === "ask";
  const hints = orchardHints(question, asking, copy.kidTip);
  const guideCfg = guideSetup(params);
  const guide = useGuide({
    koda,
    hintPopup: true,
    enabled: !practising && (guideCfg.enabled ?? false) && koda.config.isEnabled("guide_coach", true),
    setup: guideCfg,
    questionId: question.id,
    rungs: hints,
    target: -1,
    progress: picked.length + (asking ? 1 : 0),
    done: phase === "busy",
    paused: Boolean(round.feedback) || Boolean(round.score),
    useSupport: round.useSupport,
  });

  const pick = (id: string) => {
    if (!started || round.feedback || phase !== "pick") return;
    if (id.startsWith("tree-")) {
      koda.haptics.tap();
      scene.current?.shake(id);
      guide.moved();
      return;
    }
    if (picked.includes(id)) return;
    const next = [...picked, id];
    setPicked(next);
    nudger.clear();
    guide.moved();
    koda.haptics.tap();
    playChrome(koda, "pop");
    scene.current?.pick(id, next.length, numbers);
    if (!question.step.silent) void say(numberWord(next.length), { quiet: true });
  };

  const allPicked = async () => {
    if (phase !== "pick" || round.feedback) return;
    const missed = ids.find((id) => !picked.includes(id));
    if (missed) {
      nudger.nudge(ta("orchard.missed"));
      void say(ta("orchard.missed"), { quiet: true });
      scene.current?.showMissed(missed);
      guide.stumbled();
      return;
    }
    const mine = turn.current;
    setPhase("busy");
    nudger.clear();
    await scene.current?.setDown();
    if (mine !== turn.current) return;
    setPhase("ask");
    void say(ta("orchard.ask"), { quiet: true });
  };

  const choose = async (n: number) => {
    if (phase !== "ask" || round.feedback) return;
    const mine = turn.current;
    koda.haptics.tap();
    setPhase("busy");
    if (n !== question.count) {
      round.submit({
        correct: false,
        given: String(n),
        expected: String(question.count),
        errorKind: Math.abs(n - question.count) === 1 ? "off_by_one" : "off_by_more",
        title: ta("orchard.notQuite"),
        message: ta("orchard.together"),
      });
      return;
    }
    playChrome(koda, "success");
    koda.haptics.success();
    const handle = scene.current;
    if (!lined) await handle?.lineUp(picked);
    if (mine !== turn.current) return;
    setLined(true);
    handle?.cheer();
    if (handle) {
      /* Let the child see the row and hear the total before the board shows. */
      await Promise.all([spoken(say(ta("orchard.counted", { count: question.count }), { quiet: true })), new Promise((resolve) => window.setTimeout(resolve, ROW_PAUSE_MS))]);
      if (mine !== turn.current) return;
    }
    round.submit({
      correct: true,
      given: String(n),
      expected: String(question.count),
      title: ta("orchard.counted", { count: question.count }),
      message: practising ? undefined : ta("orchard.finished", { count: question.count }),
    });
  };

  /* After a wrong number: count the mangoes out together, then ask again. */
  const wasWrong = useRef(false);
  useEffect(() => {
    if (round.feedback) {
      wasWrong.current = !round.feedback.correct;
      return;
    }
    if (!wasWrong.current) return;
    wasWrong.current = false;
    const mine = turn.current;
    void (async () => {
      const aloud = (n: number) => Promise.race([say(numberWord(n), { quiet: true }), new Promise<void>((done) => window.setTimeout(done, VOICE_LIMIT_MS))]);
      if (!lined) await scene.current?.lineUp(picked, aloud);
      if (mine !== turn.current) return;
      setLined(true);
      setPhase("ask");
      void say(ta("orchard.ask"), { quiet: true });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.feedback]);

  const startOver = () => {
    reset();
    scene.current?.reset();
  };

  const stops = useMemo(countingJourney, []);
  const build = useMemo(() => buildOrchard(question.layout), [question.layout]);
  const prompt = phase === "pick" ? (question.step.silent ? ta("orchard.yourTurn") : ta("orchard.prompt")) : ta("orchard.ask");

  const treeButtons = (flat: boolean) =>
    question.layout.trees.map((spec, i) => (
      <button
        key={i}
        type="button"
        aria-label={ta("orchard.shake", { n: i + 1 })}
        onClick={() => pick(`tree-${i}`)}
        className={flat ? "absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-600" : undefined}
        style={flat ? { left: `${flatX(spec.x)}%`, top: `${flatY(spec.crownY)}%`, width: `${(spec.radius / 4.6) * 100}%`, height: `${spec.radius * 0.85 * 2 * FLAT_Y}%` } : undefined}
      />
    ));
  /* A picked mango is gone from the tree, so its button goes too. */
  const mangoButtons = (flat: boolean) =>
    ids.map((id, i) => {
      if (picked.includes(id)) return null;
      const m = question.layout.mangoes[i];
      return (
        <button
          key={id}
          type="button"
          aria-label={ta("orchard.mango", { n: i + 1 })}
          onClick={() => pick(id)}
          className={flat ? "absolute h-12 w-12 -translate-x-1/2 -translate-y-1/2" : undefined}
          style={flat ? { left: `${flatX(m.at.x)}%`, top: `${flatY(m.at.y)}%` } : undefined}
        >
          {flat && <MangoPicture className="h-full w-full" />}
        </button>
      );
    });

  const flatOrchard = (
    <div className="relative h-full w-full overflow-hidden rounded-3xl bg-sky-200" role="group" aria-label={ta("orchard.scene")}>
      <div className="absolute inset-x-0 bottom-0 h-[42%] bg-lime-300/80" />
      {treeButtons(true)}
      {mangoButtons(true)}
      <div className="absolute left-1/2 top-[63%] flex min-h-14 min-w-40 -translate-x-1/2 -translate-y-1/2 flex-wrap items-center justify-center gap-1 rounded-b-3xl rounded-t-lg bg-orange-900/60 p-2">
        {phase === "pick" || lined
          ? picked.map((id, i) => (
              <span key={id} className="flex flex-col items-center">
                {lined && <span className="text-sm font-extrabold text-white">{i + 1}</span>}
                <MangoPicture className="h-7 w-7" />
              </span>
            ))
          : null}
        {phase === "pick" && numbers && picked.length > 0 && (
          <span data-badge className="ml-1 flex h-7 w-7 items-center justify-center rounded-full bg-violet-600 text-sm font-bold text-white">
            {picked.length}
          </span>
        )}
      </div>
    </div>
  );

  return (
    <PlaceRound
      place={place}
      t={ta}
      name={ta("orchard.name")}
      from={ta("orchard.from")}
      prompt={prompt}
      sceneLabel={ta("orchard.scene")}
      build={build}
      flat={flatOrchard}
      controls={
        phase === "pick" ? (
          <>
            {mangoButtons(false)}
            {treeButtons(false)}
          </>
        ) : null
      }
      onPick={pick}
      hints={hints}
      guide={guide}
      example={{
        question: ta("orchard.example.question"),
        steps: [{ text: ta("orchard.example.step1") }, { text: ta("orchard.example.step2") }, { text: ta("orchard.example.step3") }],
        solution: ta("orchard.example.solution"),
      }}
      onStartOver={!round.feedback && phase === "pick" && picked.length > 0 ? startOver : undefined}
      demoSteps={demoSteps()}
      demoScene={(step, at) => <DemoOrchard step={step} phase={at} />}
      stops={stops}
      lessonId="count-scattered-objects"
    >
      {!round.feedback && phase === "pick" && picked.length > 0 && !(is3d && nudger.text) && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => void allPicked()}
            className="pointer-events-auto h-14 rounded-2xl bg-violet-600 px-8 text-xl font-extrabold text-white shadow-[0_5px_0_rgba(0,0,0,0.18)] transition active:translate-y-1 active:shadow-none"
          >
            {ta("orchard.done")}
          </button>
        </div>
      )}
      {!round.feedback && asking && (
        <div className="absolute inset-x-0 bottom-0 z-10 flex justify-center p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:bottom-auto sm:top-0 sm:pb-3" role="group" aria-label={ta("orchard.ask")}>
          <div className="rounded-3xl bg-white/95 px-4 py-2.5 text-center sm:px-5 sm:py-4 shadow-xl">
            <p className="text-xl font-extrabold text-ink-900">{ta("orchard.ask")}</p>
            <div className="mt-1.5 flex justify-center gap-3 sm:mt-3">
              {question.choices.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => void choose(n)}
                  className="h-14 w-16 rounded-2xl bg-violet-600 text-3xl font-extrabold text-white shadow-[0_5px_0_rgba(0,0,0,0.18)] transition active:translate-y-1 active:shadow-none"
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </PlaceRound>
  );
};

/* The flat picture uses the same layout, seen straight on. */
const FLAT_Y = 16;
const flatX = (x: number) => ((x + 4.6) / 9.2) * 100;
const flatY = (y: number) => (5.2 - y) * FLAT_Y + 2;
