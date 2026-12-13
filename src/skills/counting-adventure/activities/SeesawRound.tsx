import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { composeHints, guideSetup, isPractice, playChrome, useGuide, type DemoPhase, type DemoStep, type RoundQuestion } from "../../kit";
import { numberWord } from "../../kit/number/words";
import { spoken } from "../../kit/world3d/journey/JourneyIntro";
import { PlaceRound } from "../../kit/world3d/round/PlaceRound";
import { usePlaceRound } from "../../kit/world3d/round/usePlaceRound";
import { ta } from "../internal/i18n";
import { countingJourney } from "../internal/journeyStops";
import { buildSeesawPark, TEAM, type SeesawHandle } from "../internal/places/seesaw";
import { answerOf, compareGroups, planSame, seesawLayout, type CompareAnswer, type Groups, type SeesawLayout, type Side } from "../internal/places/seesawLayout";
import type { CountActivityProps, CountSetup, SeesawStep } from "./setup";

export interface SeesawQuestion extends RoundQuestion {
  groups: Groups;
  answer: CompareAnswer;
  practice: boolean;
  step: SeesawStep;
  layout: SeesawLayout;
}

const DEFAULT_STEPS: SeesawStep[] = [{ size: [3, 7], apart: [1, 3], numbers: true }];
const SIDES = ["left", "right"] as const;

/** Seesaw question n (1-based): two groups, and whether they are the same. Pure. */
export function buildSeesawQuestion(setup: CountSetup, index: number, same: boolean, random: () => number = Math.random): SeesawQuestion {
  const steps = setup.compare?.length ? setup.compare : DEFAULT_STEPS;
  const step = steps[Math.min(index, steps.length) - 1];
  const groups = compareGroups(step, same, random);
  const answer = answerOf(groups);
  return {
    id: `seesaw-${index}-${groups.left}-${groups.right}-${Math.floor(random() * 1e6)}`,
    taskKind: "compare_groups",
    prompt: ta("seesaw.prompt"),
    expected: answer,
    itemCount: groups.left + groups.right,
    groups,
    answer,
    practice: isPractice(setup),
    step,
    layout: seesawLayout(groups.left, groups.right, groups.spread, random),
  };
}

/** "6 is more than 4." or "5 and 5. They are the same!" */
export const seesawProof = ({ left, right }: Groups): string =>
  left === right ? ta("seesaw.even", { count: left }) : ta("seesaw.more", { more: Math.max(left, right), less: Math.min(left, right) });

/** The side to count next, or null when both are counted. */
export const nextSide = (groups: Groups, counted: Record<Side, number>): Side | null => SIDES.find((side) => counted[side] < groups[side]) ?? null;

/** Help for where the child is. Never which side has more. */
export function seesawHints(question: SeesawQuestion, counted: Record<Side, number>, paired: boolean, kidTip?: string): string[] {
  if (question.practice) return [];
  if (paired) return composeHints(ta("seesaw.hint.partner"), ta("seesaw.hint.compare"));
  const side = nextSide(question.groups, counted);
  return side ? composeHints(kidTip, ta(`seesaw.hint.${side}`)) : composeHints(ta("seesaw.hint.compare"), ta("seesaw.hint.again"));
}

/** How long the finished pairs stay in view before the result shows. */
const PAIRS_PAUSE_MS = 1600;
/** Waiting for a number word never holds the pairing longer than this. */
const VOICE_LIMIT_MS = 1400;

const BunnyPicture: React.FC<{ side: Side; className?: string; style?: React.CSSProperties }> = ({ side, ...props }) => (
  <svg viewBox="0 0 40 52" aria-hidden {...props}>
    <ellipse cx="14" cy="11" rx="4.5" ry="11" fill="#f4eef6" stroke="#cfc2d8" strokeWidth="1.2" />
    <ellipse cx="26" cy="11" rx="4.5" ry="11" fill="#f4eef6" stroke="#cfc2d8" strokeWidth="1.2" />
    <ellipse cx="14" cy="12" rx="2" ry="7" fill="#f29bb8" />
    <ellipse cx="26" cy="12" rx="2" ry="7" fill="#f29bb8" />
    <ellipse cx="20" cy="42" rx="11" ry="9.5" fill="#f4eef6" stroke="#cfc2d8" strokeWidth="1.2" />
    <circle cx="20" cy="25" r="11" fill="#f4eef6" stroke="#cfc2d8" strokeWidth="1.2" />
    <rect x="10" y="33" width="20" height="5.5" rx="2.7" fill={TEAM[side].scarf} />
    <circle cx="16" cy="24" r="1.7" fill="#2b2140" />
    <circle cx="24" cy="24" r="1.7" fill="#2b2140" />
    <circle cx="20" cy="28" r="1.4" fill="#f29bb8" />
  </svg>
);

const demoSteps = (): DemoStep[] => [
  { caption: ta("seesaw.demo.count"), hand: [[0.2, 0.35]] },
  { caption: ta("seesaw.demo.answer"), hand: [[0.2, 0.88]] },
  { caption: ta("seesaw.demo.tip"), hand: [] },
];

/** The demo: three bunnies against two, then the seesaw goes down on the side with three. */
const DemoSeesaw: React.FC<{ step: number; phase: DemoPhase }> = ({ step, phase }) => {
  const tipped = step === 2;
  const numbered = step > 0 || phase === "done";
  return (
    <div aria-hidden className="relative h-full w-full overflow-hidden rounded-3xl bg-sky-200">
      <div className="absolute inset-x-0 bottom-0 h-[55%] bg-lime-300" />
      <div className="absolute left-1/2 top-[62%] h-[12%] w-[8%] -translate-x-1/2 bg-violet-600" style={{ clipPath: "polygon(50% 0, 100% 100%, 0 100%)" }} />
      <div className="absolute left-[8%] top-[20%] h-[42%] w-[84%] transition-transform duration-700" style={{ transform: tipped ? "rotate(-7deg)" : undefined }}>
        <div className="absolute inset-x-0 bottom-0 h-[10%] rounded-full bg-orange-800/70" />
        {([["left", 3], ["right", 2]] as const).map(([side, n]) => (
          <div key={side} className={`absolute bottom-[8%] flex ${side === "left" ? "left-0" : "right-0"}`}>
            {Array.from({ length: n }, (_, i) => (
              <span key={i} className="flex w-8 flex-col items-center">
                <span className="h-5 text-sm font-extrabold text-ink-900">{numbered ? i + 1 : ""}</span>
                <BunnyPicture side={side} className="w-7" />
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * Seesaw Park: two groups of bunnies, and which side has more. Counting helps
 * and is never forced. The child answers first; only a right answer lets the
 * seesaw go, then the bunnies stand in pairs and the ones left over show why.
 */
export const SeesawRound: React.FC<CountActivityProps> = (activity) => {
  const { koda, params } = activity;
  const setup: CountSetup = { ...(params.question ?? {}) };
  /* Which questions are "the same" is decided once a round, so there is always one and never too many. */
  const plan = useRef<boolean[]>([]);
  const place = usePlaceRound<SeesawQuestion, SeesawHandle>({
    activity,
    totalQuestions: setup.questionsPerRound ?? 5,
    nextQuestion: (index) => {
      const steps = setup.compare?.length ? setup.compare : DEFAULT_STEPS;
      if (index === 1 || !plan.current.length) plan.current = planSame(steps);
      return buildSeesawQuestion(setup, index, plan.current[(index - 1) % plan.current.length]);
    },
    demoKey: "seesaw",
  });
  const { round, question, practising, nudger, scene, say, started, copy, is3d } = place;
  const numbers = !practising && Boolean(question.step.numbers) && koda.config.isEnabled("counting_badges", true);
  const [counted, setCounted] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  /** The bunnies stand one to one (after a wrong answer, or at the end). */
  const [paired, setPaired] = useState(false);
  /** This try: a new question, Start over or leaving makes the old one's late steps stop. */
  const turn = useRef(0);
  const on = (side: Side) => counted.filter((id) => id.startsWith(side)).length;
  const tally = { left: on("left"), right: on("right") };

  const reset = useCallback(() => {
    turn.current += 1;
    setCounted([]);
    setBusy(false);
    setPaired(false);
    nudger.clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    reset();
    return () => void (turn.current += 1);
  }, [question.id, reset]);

  /* Each new question is asked aloud. The first one opens with Start. */
  const opening = question.step.silent ? ta("seesaw.yourTurn") : ta("seesaw.prompt");
  useEffect(() => {
    if (started && round.index > 1 && !practising) void say(opening);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const hints = seesawHints(question, tally, paired, copy.kidTip);
  const guideCfg = guideSetup(params);
  const guide = useGuide({
    koda,
    hintPopup: true,
    enabled: !practising && (guideCfg.enabled ?? false) && koda.config.isEnabled("guide_coach", true),
    setup: guideCfg,
    questionId: question.id,
    rungs: hints,
    target: -1,
    progress: counted.length,
    done: busy,
    paused: Boolean(round.feedback) || Boolean(round.score),
    useSupport: round.useSupport,
  });
  /* When help speaks up, Koda also shows which side is still to count. */
  const cued = Boolean(guide.cue);
  useEffect(() => {
    const side = nextSide(question.groups, tally);
    if (cued && side && !paired && !busy) scene.current?.pointAt(side);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cued]);

  const count = (id: string) => {
    if (!started || round.feedback || busy) return;
    const [side, place] = id.split("-") as [Side, string];
    koda.haptics.tap();
    guide.moved();
    if (paired) {
      // They are in line and numbered: a tap says this one's number.
      scene.current?.wiggle(id);
      if (!question.step.silent) void say(numberWord(Number(place) + 1), { quiet: true });
      return;
    }
    if (counted.includes(id)) {
      scene.current?.wiggle(id);
      nudger.nudge(ta("seesaw.already"));
      void say(ta("seesaw.already"), { quiet: true });
      return;
    }
    const n = tally[side] + 1;
    setCounted([...counted, id]);
    nudger.clear();
    playChrome(koda, "pop");
    scene.current?.count(id, n, numbers);
    if (!question.step.silent) void say(numberWord(n), { quiet: true });
  };

  const choose = async (given: CompareAnswer) => {
    if (!started || busy || round.feedback) return;
    const mine = turn.current;
    koda.haptics.tap();
    nudger.clear();
    setBusy(true);
    const proof = seesawProof(question.groups);
    if (given !== question.answer) {
      const fooled = given !== "same" && given === question.groups.spread;
      round.submit({
        correct: false,
        given,
        expected: question.answer,
        errorKind: given !== "same" && question.answer !== "same" ? "reversed" : "unknown",
        title: ta("seesaw.notQuite"),
        message: paired ? ta("seesaw.hint.partner") : fooled ? ta("seesaw.space") : ta("seesaw.together"),
      });
      return;
    }
    playChrome(koda, "success");
    koda.haptics.success();
    const handle = scene.current;
    if (handle) {
      await handle.tip();
      if (mine !== turn.current) return;
      /* Said while the seesaw shows it; then the pairs show why, and stay a moment before the board. */
      const heard = spoken(say(proof, { quiet: true }));
      await handle.pairUp();
      if (mine !== turn.current) return;
      handle.cheer();
      await Promise.all([heard, new Promise((resolve) => window.setTimeout(resolve, PAIRS_PAUSE_MS))]);
      if (mine !== turn.current) return;
    }
    setPaired(true);
    round.submit({
      correct: true,
      given,
      expected: question.answer,
      title: proof,
      message: practising ? undefined : ta(question.answer === "same" ? "seesaw.allPaired" : "seesaw.leftOver"),
    });
  };

  /* After a wrong answer: give each bunny a partner, one pair at a time, then ask again. */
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
      if (!paired) await scene.current?.pairUp(aloud);
      if (mine !== turn.current) return;
      setPaired(true);
      setBusy(false);
      void say(ta("seesaw.prompt"), { quiet: true });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.feedback]);

  const startOver = () => {
    reset();
    scene.current?.reset();
  };

  const stops = useMemo(countingJourney, []);
  const build = useMemo(() => buildSeesawPark(question.layout), [question.layout]);

  const bunnyButton = (side: Side, i: number, flat: boolean) => {
    const id = `${side}-${i}`;
    const n = counted.filter((c) => c.startsWith(side)).indexOf(id) + 1;
    const at = question.layout[side][i];
    return (
      <button
        key={id}
        type="button"
        aria-label={n > 0 ? ta(`seesaw.counted.${side}`, { n }) : ta(`seesaw.bunny.${side}`, { n: i + 1 })}
        onClick={() => count(id)}
        className={flat ? "absolute flex w-11 -translate-x-1/2 -translate-y-1/2 flex-col items-center" : undefined}
        style={flat ? { left: `${50 + (at.x / 9) * 100}%`, top: `${42 + (at.z / 5.6) * 78}%` } : undefined}
      >
        {flat && (
          <>
            <BunnyPicture side={side} className={`w-9 rounded-full ${n > 0 ? "bg-white/80 ring-4 ring-violet-500" : ""}`} />
            {n > 0 && numbers && (
              <span data-badge className="-mt-2 flex h-6 w-6 items-center justify-center rounded-full bg-violet-600 text-sm font-bold text-white">
                {n}
              </span>
            )}
          </>
        )}
      </button>
    );
  };
  const everyone = (flat: boolean) => SIDES.flatMap((side) => question.layout[side].map((_, i) => bunnyButton(side, i, flat)));

  /* Without 3D: the same two groups seen from above, then the same pairs. */
  const flatPark = (
    <div className="relative h-full w-full overflow-hidden rounded-3xl bg-lime-300" role="group" aria-label={ta("seesaw.scene")}>
      {paired ? (
        <div className="absolute inset-x-2 top-[12%] flex justify-center gap-1">
          {Array.from({ length: Math.max(question.groups.left, question.groups.right) }, (_, i) => (
            <div key={i} className="flex w-10 flex-col items-center">
              {SIDES.map((side, row) => (
                <React.Fragment key={side}>
                  {row === 1 && <span className={`my-1 h-8 w-1.5 rounded-full ${i < Math.min(question.groups.left, question.groups.right) ? "bg-violet-600" : "bg-transparent"}`} />}
                  <span className="flex h-20 flex-col items-center">
                    {i < question.groups[side] && (
                      <>
                        <BunnyPicture side={side} className="w-9" />
                        <span className="text-base font-extrabold text-ink-900">{i + 1}</span>
                      </>
                    )}
                  </span>
                </React.Fragment>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="absolute inset-y-[6%] left-1/2 w-1 -translate-x-1/2 rounded-full bg-emerald-600/40" />
          {everyone(true)}
        </>
      )}
    </div>
  );

  return (
    <PlaceRound
      place={place}
      t={ta}
      name={ta("seesaw.name")}
      from={ta("seesaw.from")}
      prompt={ta("seesaw.prompt")}
      sceneLabel={ta("seesaw.scene")}
      build={build}
      flat={flatPark}
      controls={paired ? null : everyone(false)}
      onPick={count}
      hints={hints}
      guide={guide}
      example={{
        question: ta("seesaw.example.question"),
        steps: [{ text: ta("seesaw.example.step1") }, { text: ta("seesaw.example.step2") }, { text: ta("seesaw.example.step3") }],
        solution: ta("seesaw.example.solution"),
      }}
      onStartOver={!round.feedback && !busy && !paired && counted.length > 0 ? startOver : undefined}
      demoSteps={demoSteps()}
      demoScene={(step, at) => <DemoSeesaw step={step} phase={at} />}
      stops={stops}
      lessonId="comparing-two-groups"
    >
      {!round.feedback && !busy && !(is3d && nudger.text) && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
          role="group"
          aria-label={ta("seesaw.prompt")}
        >
          <div className="pointer-events-auto flex gap-2 rounded-3xl bg-white/95 p-2 shadow-xl sm:gap-3 sm:p-3">
            <AnswerButton label={ta("seesaw.left")} onClick={() => void choose("left")}>
              <BunnyPicture side="left" className="h-9" />
            </AnswerButton>
            <AnswerButton label={ta("seesaw.same")} onClick={() => void choose("same")}>
              <BunnyPicture side="left" className="h-9" />
              <span aria-hidden className="text-2xl font-extrabold text-violet-700">=</span>
              <BunnyPicture side="right" className="h-9" />
            </AnswerButton>
            <AnswerButton label={ta("seesaw.right")} onClick={() => void choose("right")}>
              <BunnyPicture side="right" className="h-9" />
            </AnswerButton>
          </div>
        </div>
      )}
    </PlaceRound>
  );
};

const AnswerButton: React.FC<{ label: string; onClick(): void; children: React.ReactNode }> = ({ label, onClick, children }) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    className="flex w-[6.2rem] flex-col items-center gap-1 rounded-2xl bg-violet-100 px-1 py-2 shadow-[0_4px_0_rgba(109,79,216,0.35)] transition active:translate-y-1 active:shadow-none sm:w-32"
  >
    <span className="flex items-center gap-1">{children}</span>
    <span className="text-base font-extrabold leading-tight text-violet-900">{label}</span>
  </button>
);
