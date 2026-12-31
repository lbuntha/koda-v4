import { useCallback, useEffect, useRef, useState } from "react";
import type { KodaSDK, SkillResult } from "../../types";
import type { Pace } from "../round/pace";
import { useSkillRound, type RoundController, type RoundQuestion } from "../round/useSkillRound";
import { useTogether } from "../round/useTogether";
import { playAnswerSound, playChrome } from "../round/answerSound";
import { HAND_MS } from "./EarlyStage";

/**
 * A round for children of 3 to 5, who cannot read and copy what they see.
 *
 * The same scored round as every skill (`useSkillRound`), with four changes:
 *
 *  1. Koda goes first. A question Koda answers itself, with the hand showing
 *     the move, then "Your turn!". Never scored. A tap skips it.
 *  2. Every question is one short spoken sentence, said again if nothing happens.
 *  3. A miss opens no card. The picture shakes, and Koda does the question with
 *     the child: the sentence again, and the hand on the right one. The log
 *     still knows it was not right first time.
 *  4. Still nothing after hearing it twice: the same help, unasked.
 */

/** Where Koda's own turn has got to. `null` once it is the child's. */
/** A line, or several recordings said one after another. */
export type Speech = string | readonly string[];
export type DemoStep = "look" | "move" | "done" | null;

/** Longest wait for a spoken line, so a silent voice never holds a child up. A long line gets longer. */
const voiceCap = (text: string) => Math.max(6000, text.length * 130);
const LOOK_MS = 700;
const MOVE_MS = HAND_MS + 100;
const DONE_MS = 1300;
/** How long the shake lasts before the child can try again. */
const SHAKE_MS = 700;
/** Time to see the picture land before the praise card covers it. */
const LAND_MS = 750;

/** Longest wait for a recorded "Nice work!" or "Try again" before the next line. */
const REACTION_CAP_MS = 2500;

/** The celebration already gives a line this long; a longer one holds it back by the rest. */
const PRAISE_ROOM_MS = 2200;
const speakingMs = (text: string) => text.length * 70;

const wait = (ms: number) => new Promise<void>((done) => window.setTimeout(done, ms));

export interface EarlyRoundOptions<Q extends RoundQuestion> {
  koda: KodaSDK;
  level: number;
  totalQuestions: number;
  /** No demo and no help: the child is on their own. The question is still spoken. */
  practising?: boolean;
  resumable?: boolean;
  /** A separate worked example, so showing it never consumes a scored item. */
  demonstration?(): Q;
  /** Keep the coach out of an unscored investigation before the question. */
  exploring?(question: Q): boolean;
  landingMs?: number;
  /** Answer with the recorded right and wrong voices first, then the round's own line. */
  reactions?: boolean;
  /** See `useSkillRound`. */
  finishEarly?: boolean;
  build(index: number, pace?: Pace): Q;
  /** What Koda says for a question: the same sentence that is on screen. */
  sentence(question: Q): Speech;
  /** What Koda says when it helps, after a miss or a long wait. Without it, the sentence again. */
  explain?(question: Q): Speech;
  /** "Watch me." and "Your turn!", in the child's language. */
  words: { watch: string; yourTurn: string };
  onComplete?(result: SkillResult): void;
}

export interface EarlyRound<Q extends RoundQuestion> {
  round: RoundController;
  /** The question on screen: Koda's while it shows, then the child's. */
  question: Q;
  demo: DemoStep;
  skipDemo(): void;
  replayDemo?(): void;
  /** Koda is helping with this question: glow the right one. */
  helping: boolean;
  /** Draw the hand now. */
  showHand: boolean;
  /** The name of the thing that was just wrong, while it shakes. */
  shaking: string | null;
  /** The child can act. */
  live: boolean;
  say(text: Speech): Promise<void>;
  /** The child did something: start the idle clock again. */
  touch(): void;
  /** One part of the question is right, with more to go. */
  step(): void;
  right(given: string, title: string): void;
  wrong(name: string, given: string): void;
}

export function useEarlyRound<Q extends RoundQuestion>({
  koda, level, totalQuestions, practising = false, resumable, demonstration, exploring, landingMs = LAND_MS, reactions = false, build, sentence, explain = sentence, words, onComplete, finishEarly,
}: EarlyRoundOptions<Q>): EarlyRound<Q> {
  const round = useSkillRound({
    koda, totalQuestions, levelNumber: level, onComplete,
    nextQuestion: build, resumable, finishEarly,
    // The praise is said by the board, in words the child just worked with.
    answerSound: false,
  });

  /** Whose turn it is to speak: a newer line, or the end, drops what is left of an older one. */
  const speaking = useRef(0);
  const say = useCallback(async (text: Speech): Promise<void> => {
    if (!koda.config.isEnabled("audio_speech", true)) return;
    const mine = (speaking.current += 1);
    for (const line of typeof text === "string" ? [text] : text) {
      if (!line || speaking.current !== mine) continue;
      const spoken = koda.speech.say(line, { rate: koda.config.get("speechRate", 1.0) }).catch(() => {});
      await Promise.race([spoken, wait(voiceCap(line))]);
    }
  }, [koda]);

  /** Moves on with everything the child does, so a line that waited is dropped when it is too late. */
  const moment = useRef(0);
  /** The recorded reaction, then `next` if the child has not gone on. */
  const react = useCallback((correct: boolean, next: () => void): Promise<void> => {
    const now = (moment.current += 1);
    speaking.current += 1;
    let over = () => {};
    const heard = new Promise<void>((done) => { over = done; });
    // None recorded, or not wanted: the round's own line at once.
    if (!reactions || !playAnswerSound(koda, correct, () => over())) { next(); return Promise.resolve(); }
    return Promise.race([heard, wait(REACTION_CAP_MS)]).then(() => { if (moment.current === now) next(); });
  }, [koda, reactions]);

  const shows = !practising && koda.config.isEnabled("koda_first", true);
  const [demoQuestion] = useState<Q | null>(() => (shows ? demonstration?.() ?? build(1) : null));
  const [demo, setDemo] = useState<DemoStep>(shows ? "look" : null);
  const question = demo && demoQuestion ? demoQuestion : round.question as Q;

  const latest = useRef({ sentence, words, say });
  latest.current = { sentence, words, say };

  /** The question said last, so that each is said once. */
  const saidFor = useRef<string | null>(null);

  // Koda's turn, once, as the round opens.
  const skipped = useRef(false);
  const [replay, setReplay] = useState(0);
  const replayDemo = () => {
    if (demo || !demoQuestion) return;
    koda.speech.stop();
    round.useSupport("walkthrough");
    skipped.current = false;
    // The child comes back to their own question, so it is said again.
    saidFor.current = null;
    setDemo("look");
    setReplay(n => n + 1);
  };
  useEffect(() => {
    if (!demoQuestion) return undefined;
    let here = true;
    const going = () => here && !skipped.current;
    void (async () => {
      await wait(LOOK_MS);
      if (going()) await latest.current.say(latest.current.words.watch);
      if (going()) await latest.current.say(latest.current.sentence(demoQuestion));
      if (!going()) return;
      setDemo("move");
      await wait(MOVE_MS);
      if (!going()) return;
      setDemo("done");
      await wait(DONE_MS);
      if (going()) await latest.current.say(latest.current.words.yourTurn);
      if (going()) setDemo(null);
    })();
    return () => { here = false; };
  }, [demoQuestion, replay]);

  const skipDemo = useCallback(() => {
    skipped.current = true;
    speaking.current += 1;
    koda.speech.stop();
    setDemo(null);
  }, [koda]);

  const [landing, setLanding] = useState(false);
  const live = !demo && !landing && !round.feedback && !round.score;
  const asked = round.question as Q;

  // Each new question is said once, when it is the child's turn.
  useEffect(() => {
    if (demo || round.score || saidFor.current === asked.id) return;
    saidFor.current = asked.id;
    moment.current += 1;
    void latest.current.say(latest.current.sentence(asked));
  }, [demo, asked, round.score]);

  const together = useTogether({
    questionId: asked.id,
    order: [0],
    sayStart: () => say(explain(asked)),
    sayStep: () => undefined,
    useSupport: round.useSupport,
  });

  const helping = live && together.glowing === 0;

  const canHelp = !practising && koda.config.isEnabled("learn_together", true);
  const canPrompt = !practising && !exploring?.(asked) && koda.config.isEnabled("guide_coach", true);

  // Nothing for a while: say it again; still nothing: show the move.
  const [touched, setTouched] = useState(0);
  const touch = useCallback(() => { moment.current += 1; setTouched((n) => n + 1); }, []);
  const idleMs = koda.config.get("coachIdleSeconds", 8) * 1000;
  const help = useRef(together.start);
  help.current = together.start;
  useEffect(() => {
    if (!live || !canPrompt || helping) return undefined;
    const again = window.setTimeout(() => void latest.current.say(latest.current.sentence(asked)), idleMs);
    const show = canHelp ? window.setTimeout(() => help.current(), idleMs * 2) : undefined;
    return () => {
      window.clearTimeout(again);
      window.clearTimeout(show);
    };
  }, [live, canPrompt, canHelp, helping, idleMs, touched, asked]);

  /** What a miss is followed by: Koda's help, or in practice the question again. */
  const afterMiss = useRef(() => {});
  afterMiss.current = () => (canHelp ? help.current() : void latest.current.say(latest.current.sentence(asked)));

  const [shaking, setShaking] = useState<string | null>(null);
  const wrong = useCallback((name: string, given: string) => {
    if (!live) return;
    setShaking(name);
    playChrome(koda, "pop");
    if (reactions) react(false, () => afterMiss.current());
    round.submit({ correct: false, given, title: "" });
  }, [live, koda, round, reactions, react]);

  // The shake is the whole verdict. When it ends, the question opens again.
  const advance = useRef(round.advance);
  advance.current = round.advance;
  const missed = round.feedback?.status === "incorrect";
  useEffect(() => {
    if (!missed) return undefined;
    const id = window.setTimeout(() => {
      setShaking(null);
      advance.current();
      if (!reactions) afterMiss.current();
    }, SHAKE_MS);
    return () => window.clearTimeout(id);
  }, [missed, reactions]);

  const submit = useRef(round.submit);
  submit.current = round.submit;
  const landed = useRef<number | undefined>(undefined);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => { here.current = false; moment.current += 1; speaking.current += 1; window.clearTimeout(landed.current); };
  }, []);
  const right = useCallback((given: string, title: string) => {
    if (!live) return;
    playChrome(koda, "success");
    koda.haptics.success();
    const reacted = react(true, () => void say(title));
    setLanding(true);
    const land = () => {
      setLanding(false);
      submit.current({ correct: true, given, title });
    };
    if (!reactions || !koda.speech.isEnabled()) { landed.current = window.setTimeout(land, landingMs); return; }
    // The next question waits until the praise has been heard.
    void Promise.all([reacted, wait(landingMs)]).then(() => {
      if (here.current) landed.current = window.setTimeout(land, Math.max(0, speakingMs(title) - PRAISE_ROOM_MS));
    });
  }, [live, koda, say, react, reactions, landingMs]);

  /** One part of a question is right and there is more to do: the help has done its job. */
  const step = useCallback(() => { together.tap(0); touch(); }, [together, touch]);

  return {
    round, question, demo, skipDemo, replayDemo: demoQuestion ? replayDemo : undefined, live, say, touch, step, right, wrong, shaking, helping,
    showHand: demo === "move" || helping,
  };
}
