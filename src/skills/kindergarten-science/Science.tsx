import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Check, FlaskConical, RotateCcw, Volume2 } from 'lucide-react';
import type { ActivityProps, WorksheetSource } from '../types';
import { DragPiece, EarlyRoundView, useEarlyRound } from '../kit/early';
import { Card } from './Art';
import { Trial, type TrialProps } from './Experiment';
import { BASE_LANGUAGE, currentLanguage } from '../../lib/i18n';
import { deck, hands, label, labs, line, observation, promptFor, spokenFor, words, type Params, type Question } from './questions';
import './science.css';

interface Step {
  id: string;
  phase: 'try' | 'watch' | 'answer' | 'done';
  pick?: string;
}
const exploring = (q: Question, step: Step) =>
  !!q.trial && (step.id !== q.id || step.phase === 'try' || step.phase === 'watch');
function prompt(q: Question, step: Step) {
  if (!q.trial || !exploring(q, step)) return promptFor(q);
  if (step.id !== q.id) return words.guess + ' ' + promptFor(q.trial);
  return step.phase === 'try' ? words.tryIt : words.again;
}
/** The same, as Koda says it. English is one recording for the whole sentence. */
function speech(q: Question, step: Step): string[] {
  if (!q.trial || !exploring(q, step)) return spokenFor(q);
  if (step.id !== q.id) {
    const parts = spokenFor(q.trial);
    return currentLanguage() === BASE_LANGUAGE ? [words.guess + ' ' + parts[0]] : [words.guess, ...parts];
  }
  return [prompt(q, step)];
}
function Result({ scene, choice, marks, moveLamp }: TrialProps) {
  return (
    <div className="ks-scene" data-mode={scene.mode} data-running={!!choice}>
      <Trial scene={scene} choice={choice} marks={marks} moveLamp={moveLamp} />
    </div>
  );
}

export function Science({ koda, params, level, lesson, onComplete }: ActivityProps<Params>) {
  const [round] = useState(() => deck(params));
  const [step, setStep] = useState<Step>({ id: '', phase: 'answer' });
  const [marks, setMarks] = useState<string[]>([]);
  const early = useEarlyRound<Question>({
    koda,
    level,
    totalQuestions: round.total,
    practising: round.practice,
    resumable: round.practice,
    words,
    onComplete,
    demonstration: round.demonstration,
    build: round.build,
    sentence: (q) => speech(q, step),
    exploring: (q) => exploring(q, step),
    landingMs: 1550,
  });
  const q = early.question;
  const trial = exploring(q, step);
  const scene = trial ? q.trial! : q;
  const phase = step.id === q.id ? step.phase : trial ? 'guess' : 'answer';
  const selected = step.id === q.id ? step.pick : undefined;
  const action = phase === 'try' || phase === 'watch';
  const outcome = early.demo === 'done' ? scene.answer : phase === 'done' || phase === 'watch' ? selected : undefined;
  const [observed, setObserved] = useState(false);
  useEffect(() => {
    if (phase !== 'watch') {
      setObserved(false);
      return;
    }
    const timer = window.setTimeout(() => setObserved(true), 1350);
    return () => window.clearTimeout(timer);
  }, [phase]);
  const sceneKey = q.id + (trial ? '-trial' : '-question');
  const area = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState('');
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useLayoutEffect(() => {
    let here = true;
    setFailed(false);
    const images = Array.from(area.current?.querySelectorAll('img') ?? []);
    const pending = images.filter((im) => typeof im.decode === 'function' && (!im.complete || !im.naturalWidth));
    if (!pending.length) setReady(sceneKey);
    else
      void Promise.all(pending.map((im) => im.decode()))
        .then(() => {
          if (here) setReady(sceneKey);
        })
        .catch(() => {
          if (here) setFailed(true);
        });
    return () => {
      here = false;
    };
  }, [sceneKey, retry]);
  const live = early.live && !outcome && !action && ready === sceneKey && !failed;
  const [picked, setPicked] = useState('');
  const drag = hands.includes(scene.mode) && !!scene.subject && !round.practice && scene.mode !== 'track';
  const next = String(scene.choices.indexOf(scene.answer));
  const [compact, setCompact] = useState(() => window.matchMedia?.('(max-height: 700px)')?.matches);
  useEffect(() => {
    const screen = window.matchMedia?.('(max-height: 700px)');
    const change = () => setCompact(screen.matches);
    screen?.addEventListener?.('change', change);
    return () => screen?.removeEventListener?.('change', change);
  }, []);
  function choose(i: number) {
    if (!live) return;
    const value = scene.choices[i];
    if (!value) return;
    early.touch();
    if (trial) {
      setStep({ id: q.id, phase: 'try', pick: value });
      void early.say(words.tryIt);
      return;
    }
    if (value !== scene.answer) {
      early.wrong(String(i), label(value));
      return;
    }
    if (q.mode === 'chart') setMarks((old) => [...old, value]);
    setStep({ id: q.id, phase: 'done', pick: value });
    early.right(q.expected, line(observation(scene, value)));
  }
  function advance() {
    early.touch();
    if (phase === 'try') {
      setStep({ id: q.id, phase: 'watch', pick: selected });
      void early.say(line(observation(scene, selected!)));
    } else if (observed) {
      setStep({ id: q.id, phase: 'answer' });
      void early.say(spokenFor(q));
    }
  }
  const board = (
    <Result
      scene={scene}
      choice={outcome}
      moveLamp={
        live && !round.practice
          ? (near) => choose(scene.choices.findIndex((c) => c.startsWith(near ? '@near' : '@far')))
          : undefined
      }
      marks={early.demo ? (outcome ? [outcome] : []) : marks}
    />
  );
  const audio = koda.config.isEnabled('audio_speech', true);
  const carry = (
    <span className="ks-carry">
      <Card value={scene.subject} />
    </span>
  );
  const move = drag ? { from: 'sample', to: next, carry } : { from: next };
  return (
    <EarlyRoundView
      early={early}
      koda={koda}
      lesson={lesson}
      totalQuestions={round.total}
      compactPrompt={compact}
      fallbackTitle="Science Explorers"
      prompt={prompt(q, step)}
      watching={promptFor(q)}
      move={move}
    >
      <div className="ks-board" key={sceneKey + retry} ref={area} data-mode={q.mode}>
        {failed && (
          <button
            type="button"
            className="ks-action"
            onClick={() => {
              setFailed(false);
              setRetry((n) => n + 1);
            }}
          >
            <RotateCcw />
            {words.reload}
          </button>
        )}
        {drag && !outcome ? (
          <div className="ks-scene">
            <DragPiece
              name="sample"
              flight={sceneKey}
              label={line(label(scene.subject))}
              onTouch={early.touch}
              disabled={!live}
              picked={picked === sceneKey}
              onPick={() => {
                setPicked(sceneKey);
                void early.say(line(label(scene.subject)));
              }}
              onDrop={(name) => choose(Number(name))}
              carried={early.demo === 'move'}
            >
              <Card value={scene.subject} />
            </DragPiece>
          </div>
        ) : (
          (scene.subject || scene.mode === 'chart') && board
        )}
        <div className="ks-choices" style={{ gridTemplateColumns: 'repeat(' + scene.choices.length + ', minmax(0,1fr))' }}>
          {scene.choices.map((value, i) => {
            const right = outcome && value === scene.answer;
            const hint = early.helping && value === scene.answer;
            const state = right
              ? 'hit'
              : hint
                ? 'help'
                : String(i) === early.shaking
                  ? 'miss'
                  : selected === value && !outcome
                    ? 'chosen'
                    : '';
            return (
              <div className="ks-option" key={value} data-state={state}>
                <button
                  type="button"
                  className="ks-choice"
                  data-early={i}
                  data-drop={drag ? i : undefined}
                  disabled={!live}
                  aria-label={line(label(value))}
                  onClick={() => choose(i)}
                >
                  <Card value={value} />
                  {right && <Check className="ks-tick" />}
                </button>
                {audio && (
                  <button
                    type="button"
                    disabled={!live}
                    className="ks-hear"
                    aria-label={words.listen + ' ' + line(label(value))}
                    onClick={() => {
                      early.touch();
                      void early.say(line(label(value)));
                    }}
                  >
                    <Volume2 size={20} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {action ? (
          <button type="button" className="ks-action" disabled={phase === 'watch' && !observed} onClick={advance}>
            {phase === 'try' ? (
              <>
                <FlaskConical />
                {words.tryIt}
              </>
            ) : (
              <>
                {words.again}
                <ArrowRight />
              </>
            )}
          </button>
        ) : (
          early.replayDemo && (
            <button type="button" className="ks-replay" disabled={!live} onClick={early.replayDemo}>
              <RotateCcw size={18} />
              {words.replay}
            </button>
          )
        )}
      </div>
    </EarlyRoundView>
  );
}

export const worksheet: WorksheetSource<Params> = {
  build: (params, index) => deck(params).build(index),
  prompt: (q: Question) => promptFor(q),
  printed: (q: Question) => ({
    text: promptFor(q) + ' ' + (labs.includes(q.mode) ? words.paper : words.choose),
    answer: line(q.expected),
  }),
  figure: (q: Question) => (
    <div className="ks-board ks-paper">
      {q.subject && <Result scene={q} marks={[]} />}
      <div className="ks-row">
        {q.choices.map((value) => (
          <span className="ks-option" key={value}>
            <Card value={value} />
            {line(label(value))}
          </span>
        ))}
      </div>
    </div>
  ),
};
