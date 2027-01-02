import React, { useEffect, useRef } from "react";
import { Maximize2, Minimize2, Volume2 } from "lucide-react";
import { KodaLoading } from "../../../../components/ui/UISpinner";
import { useT } from "../../../../lib/i18n";
import { HowToPlay, type DemoPhase, type DemoStep } from "../../chrome/HowToPlay";
import { SkillRound } from "../../chrome/SkillRound";
import type { WorkedExample } from "../../chrome/SkillGuide";
import type { GuideController } from "../../round/useGuide";
import type { RoundQuestion } from "../../round/useSkillRound";
import { ResultsStage } from "../results/ResultsStage";
import { JourneyIntro, type JourneyStop } from "../journey/JourneyIntro";
import { FULL_STAGE, useStageFullscreen } from "../useStageFullscreen";
import { VerdictControls } from "../VerdictControls";
import { GlassButton } from "../ui/GlassButton";
import { World3D, type PlaceBuilder } from "../World3D";
import type { PlaceRoundState, TalkingPlace } from "./usePlaceRound";

interface PlaceRoundProps<Q extends RoundQuestion, H extends TalkingPlace> {
  place: PlaceRoundState<Q, H>;
  /** The skill's words: needs the journey's keys and `start.go`, `start.listen`, `start.how`. */
  t(key: string, vars?: Record<string, string | number>): string;
  name: string;
  /** Small line over the start screen's title, e.g. "Counting · Lesson 1". */
  from: string;
  /** What the child is asked now. */
  prompt: string;
  sceneLabel: string;
  build: PlaceBuilder<H>;
  /** The whole game without 3D, for a device that cannot draw it. */
  flat: React.ReactNode;
  /** The same moves as buttons, for a screen reader over the 3D scene. */
  controls: React.ReactNode;
  onPick(id: string): void;
  hints: string[];
  /** The Hint button and its worked example. Left out when the game itself shows how. */
  guide?: GuideController;
  example?: WorkedExample;
  onStartOver?(): void;
  demoSteps: DemoStep[];
  demoScene(step: number, phase: DemoPhase): React.ReactNode;
  /** The journey in. Not needed with `atPlace`. */
  stops?: JourneyStop[];
  /** Koda's words, right / try again and its button all in glass, instead of drawn in 3D. */
  glass?: boolean;
  /** One scene for the whole lesson (a big world). Without it every question builds its own. */
  lasting?: boolean;
  /** How long a right answer stays before the next question (ms). */
  praiseMs?: number;
  /** Which stop this is when the host gave no lesson. */
  lessonId: string;
  /** Buttons and words over the scene (answer choices, "All picked!"). Hidden until the child starts. */
  children?: React.ReactNode;
}

/**
 * The screen around a 3D place: the journey in, the start card, the scene with
 * full screen, Koda's bubble, the verdict board and How to play. Every place
 * lesson looks and behaves the same; a place passes its scene and its words.
 */
export function PlaceRound<Q extends RoundQuestion, H extends TalkingPlace>(props: PlaceRoundProps<Q, H>) {
  const { place, t: words, name, prompt, sceneLabel, demoSteps } = props;
  const { koda, lesson, round, copy, practising, speaks, nudger, is3d, verdict, bubble, say, arrived, started, demo } = place;
  const { t } = useT();
  const stage = useRef<HTMLDivElement>(null);
  const { full, toggle: toggleFull } = useStageFullscreen();

  /* The start screen: what this lesson is and how to play, said by Koda, then Start. */
  const introduce = () => void say(copy.audioPrompt ?? prompt);
  // Said once as the start screen opens.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (arrived) introduce();
  }, [arrived]);

  const closeDemo = () => {
    koda.speech.stop();
    demo.close();
  };

  return (
    <SkillRound
      resultsScene={(results) => <ResultsStage results={results} />}
      praiseMs={props.praiseMs}
      feedbackView={is3d ? (view) => <VerdictControls view={view} stage={stage.current} onVerdict={place.setVerdict} glass={props.glass} /> : undefined}
      koda={koda}
      lesson={lesson}
      fallbackTitle={name}
      round={round}
      totalQuestions={place.totalQuestions}
      compactPrompt={props.glass}
      prompt={arrived ? prompt : words("journey.map")}
      iconName="star"
      iconTone="cyan"
      hints={props.hints}
      nudge={is3d ? null : nudger.text}
      guide={practising ? undefined : props.guide}
      guideMethod={copy.stepByStep}
      guideExample={props.example}
      onStartOver={props.onStartOver}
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
            full
              ? `${FULL_STAGE} bg-sky-200`
              : props.glass
                ? "relative isolate h-[calc(100dvh-196px)] max-h-[860px] min-h-60 sm:h-[calc(100dvh-156px)] w-full overflow-hidden rounded-3xl"
                : "relative isolate w-full overflow-hidden rounded-3xl aspect-[4/5] max-h-[calc(100dvh-180px)] sm:aspect-auto sm:h-[calc(100dvh-210px)] sm:min-h-[340px] sm:max-h-[860px]"
          }
        >
          {!arrived && (
            <JourneyIntro
              koda={koda}
              stops={props.stops ?? []}
              t={words}
              lessonId={lesson?.id ?? props.lessonId}
              practice={practising}
              say={say}
              lessonStars={place.lessonStars}
              onArrive={() => place.setArrived(true)}
            />
          )}
          {arrived && (
            <World3D
              key={props.lasting ? "world" : round.question.id}
              verdict={verdict}
              paused={Boolean(round.score)}
              speech={nudger.speech ?? (bubble && started ? { key: place.lineKey, tone: "say", text: bubble } : null)}
              glassSpeech={props.glass}
              build={props.build}
              label={sceneLabel}
              fallback={props.flat}
              loading={
                <div className="flex h-full w-full items-center justify-center rounded-3xl bg-gradient-to-b from-sky-200 to-emerald-200 dark:from-slate-950 dark:to-violet-950">
                  <KodaLoading label={name} />
                </div>
              }
              onReady={(handle) => {
                place.scene.current = handle;
                handle.talk(place.talking.current);
                place.setIs3d(true);
              }}
              onPick={props.onPick}
              onLost={() => {
                place.scene.current = null;
                place.setIs3d(false);
              }}
            />
          )}
          {is3d && <div className="sr-only">{props.controls}</div>}
          {is3d && nudger.text && (
            <p className="sr-only" role="status">
              {nudger.title}. {nudger.text}
            </p>
          )}
          {arrived && !started && (
            <div className="absolute inset-0 z-20 flex items-end justify-center bg-gradient-to-t from-violet-950/30 via-transparent to-transparent p-3 sm:items-center">
              <div className="koda-glass-strong koda-thought max-h-full w-full max-w-md overflow-y-auto rounded-[2rem] p-5" role="dialog" aria-label={lesson?.title ?? name}>
                <p className="text-sm font-bold text-violet-800">
                  {name} · {props.from}
                </p>
                <h2 className="mt-1 text-2xl font-black leading-tight text-slate-900">{copy.targetObjective ?? prompt}</h2>
                {bubble && !props.glass && <p className="koda-glass-chip mt-2 rounded-2xl px-3 py-2 text-base font-semibold text-violet-900">{bubble}</p>}
                <ol className={`mt-3 space-y-2 ${props.glass ? "[@media(max-height:500px)]:hidden" : ""}`}>
                  {(copy.stepByStep ?? []).map((line, i) => (
                    <li key={i} className="koda-glass-chip flex items-center gap-3 rounded-2xl px-3 py-2 text-base font-semibold text-slate-800">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-600 text-sm font-bold text-white">{i + 1}</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ol>
                {!practising && (
                  <GlassButton quiet onClick={demo.show} className="mt-1">
                    {words("start.how")}
                  </GlassButton>
                )}
                <div className={`${practising ? "mt-4" : "mt-1"} flex gap-2`}>
                  {speaks && (
                    <button type="button" onClick={introduce} aria-label={words("start.listen")} className="koda-press koda-glass-chip flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-violet-800">
                      <Volume2 className="h-6 w-6" />
                    </button>
                  )}
                  <GlassButton
                    primary
                    big
                    className="flex-1"
                    onClick={() => {
                      place.setStarted(true);
                      void say(prompt);
                    }}
                  >
                    {words("start.go")}
                  </GlassButton>
                </div>
              </div>
            </div>
          )}
          {arrived && started && props.children}
          <button
            type="button"
            onClick={toggleFull}
            aria-label={full ? t("round.exitFullscreen") : t("round.fullscreen")}
            className="absolute left-3 top-3 z-30 flex h-11 w-11 items-center justify-center rounded-full text-slate-900 koda-glass koda-press"
            style={full ? { top: "calc(0.75rem + env(safe-area-inset-top))" } : undefined}
          >
            {full ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {!practising && (
        <HowToPlay open={demo.open} steps={demoSteps} scene={props.demoScene} onClose={closeDemo} speak={(line) => say(line)} />
      )}
    </SkillRound>
  );
}
