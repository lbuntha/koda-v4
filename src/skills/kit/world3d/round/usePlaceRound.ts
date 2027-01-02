import { useCallback, useEffect, useRef, useState } from "react";
import type { ActivityProps } from "../../../types";
import { isPractice } from "../../practice";
import type { Pace } from "../../round/pace";
import { playCopy } from "../../round/hints";
import { useHowToPlay } from "../../chrome/HowToPlay";
import { useSkillRound, type RoundQuestion } from "../../round/useSkillRound";
import type { Verdict3D } from "../effects/verdict";
import type { PlaceHandle } from "../World3D";
import { useNudge } from "../useNudge";

/** How long a line stays up at least, so a child can read it when the voice is short or missing. */
const readingMs = (line: string) => 1400 + line.length * 45;

/** What every place's scene can do for the round around it. */
export interface TalkingPlace extends PlaceHandle {
  /** Koda talks (mouth and head move) while a voice line plays. */
  talk(on: boolean): void;
}

interface UsePlaceRoundOptions<Q extends RoundQuestion> {
  activity: Pick<ActivityProps<Record<string, unknown>>, "koda" | "params" | "lesson" | "onComplete">;
  /** Builds question n (1-based), a little easier or harder by `pace`. The place owns what a question is. */
  nextQuestion(index: number, pace?: Pace): Q;
  totalQuestions: number;
  /** Remembers that the child has seen this place's "How to play". */
  demoKey: string;
  /** No journey in: the skill already took the child to the place. */
  atPlace?: boolean;
}

/**
 * The state of a lesson played in a 3D place: the round, Koda's voice and
 * bubble, the "not yet" nudge, the way in, the start screen and the verdict.
 * A place adds its own game on top; `PlaceRound` draws all the shared parts.
 */
export function usePlaceRound<Q extends RoundQuestion, H extends TalkingPlace>({ activity, nextQuestion, totalQuestions, demoKey, atPlace = false }: UsePlaceRoundOptions<Q>) {
  const { koda, params, lesson, onComplete } = activity;
  const practising = isPractice((params.question ?? {}) as { practice?: boolean });
  const copy = playCopy(params);
  const speaks = koda.config.isEnabled("audio_speech", true);
  const nudger = useNudge();
  const scene = useRef<H | null>(null);
  const [is3d, setIs3d] = useState(false);
  /* Right / try again is shown in the scene (3D board, star, confetti). */
  const [verdict, setVerdict] = useState<Verdict3D | null>(null);
  const demo = useHowToPlay(`${koda.skillId}/${demoKey}`, false);

  const round = useSkillRound({
    koda,
    resumable: practising,
    totalQuestions,
    levelNumber: lesson?.levelNumber ?? 1,
    // Koda says the lesson's instruction on the start screen instead.
    intro: undefined,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    nextQuestion: useCallback(nextQuestion, [params]),
    onComplete,
  });

  /*
   * Every spoken line comes out of Koda: the mouth moves while it plays and a
   * speech bubble shows the words, so a child sees who is talking. `quiet`
   * leaves the bubble out, where it would cover what the child is looking at.
   */
  const [bubble, setBubble] = useState<string | null>(null);
  const lineSeq = useRef(0);
  const talking = useRef(false);
  /* Bubble timers, cleared when the lesson closes: one firing after unmount
     set state on a screen that is gone (and failed CI once the test was over). */
  const timers = useRef(new Set<number>());
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  };
  const say = (line: string, options: { quiet?: boolean } = {}): Promise<void> => {
    if (!speaks) return Promise.resolve();
    const mine = ++lineSeq.current;
    const since = Date.now();
    setBubble(options.quiet ? null : line);
    // Even if the voice never reports its end, the bubble goes after a while.
    later(() => lineSeq.current === mine && setBubble(null), 2200 + line.length * 60);
    talking.current = true;
    scene.current?.talk(true);
    return koda.speech
      .say(line, { rate: koda.config.get("speechRate", 1.0) })
      .catch(() => {})
      .finally(() => {
        if (lineSeq.current !== mine) return;
        talking.current = false;
        scene.current?.talk(false);
        later(() => lineSeq.current === mine && setBubble(null), Math.max(500, readingMs(line) - (Date.now() - since)));
      });
  };
  // Leaving the lesson ends the line with it: nothing talks over the next screen.
  useEffect(() => () => {
    koda.speech.stop();
    // Nothing that was waiting may touch this screen once it is gone.
    lineSeq.current += 1;
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current.clear();
  }, [koda]);
  // A new question starts with a clean slate: no words left over from the last one.
  useEffect(() => setBubble(null), [round.question.id]);

  /* The way in (map, trail, gate puzzle) comes first; the place loads after it. */
  const [arrived, setArrived] = useState(atPlace);
  const [started, setStarted] = useState(false);
  const [lessonStars, setLessonStars] = useState<Readonly<Record<string, number>>>();
  useEffect(() => {
    void koda.progress.snapshot().then((snap) => setLessonStars(snap.lessonStars)).catch(() => {});
  }, [koda]);

  return {
    koda,
    lesson,
    round,
    question: round.question as Q,
    totalQuestions,
    copy,
    practising,
    speaks,
    nudger,
    scene,
    is3d,
    setIs3d,
    verdict,
    setVerdict,
    demo,
    bubble,
    lineKey: `say-${lineSeq.current}`,
    talking,
    say,
    arrived,
    setArrived,
    started,
    setStarted,
    lessonStars,
  };
}

export type PlaceRoundState<Q extends RoundQuestion, H extends TalkingPlace> = ReturnType<typeof usePlaceRound<Q, H>>;
