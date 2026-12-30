import { useMemo, useState, useRef, useEffect } from 'react';
import { ArrowRight, Check, LifeBuoy, Undo2, Play, RotateCcw } from 'lucide-react';
import type { ActivityProps, WorksheetSource } from '../types';
import { EarlyRoundView, useEarlyRound } from '../kit/early';
import { Board, slot } from './Board';
import {
  deck,
  demo,
  demoLine,
  observation,
  labels,
  matches,
  tips,
  answer,
  type Question,
  type Params,
  type Scene,
} from './questions';
import './science.css';

type Phase = 'guess' | 'running' | 'observe' | 'answer' | 'done';
interface Work {
  question: Question;
  phase: Phase;
  parts: number[];
  turned: number[];
  flags: number[];
  note: string;
}
function start(q: Question): Work {
  return {
    question: q,
    phase: q.trial ? 'guess' : 'answer',
    parts: q.trial ? q.trial.target.map(() => -1) : q.initial,
    turned: [],
    flags: [],
    note: '',
  };
}
function example(s: Scene, done: boolean) {
  const parts = s.target.slice();
  if (!done) {
    if (s.mode === 'path') parts.pop();
    else parts[parts.length - 1] = -1;
  }
  return parts;
}
function line(q: Question, state: Work | null) {
  if (q.id.endsWith('-0')) return demoLine(q.main);
  if (!q.trial) return q.prompt;
  const phase = state?.question === q ? state.phase : 'guess';
  if (phase === 'guess') return labels.guess + ' ' + q.trial.prompt;
  if (phase === 'running') return labels.watchTest;
  if (phase === 'observe') return observation(q.trial);
  return q.fix ? q.prompt : labels.again + ' ' + q.prompt;
}

export function Science({ params, level, koda, onComplete, lesson }: ActivityProps<Params>) {
  const setup = { ...params, ...params.question };
  const practice = !!(setup.practice || lesson?.practice),
    total = setup.questionsPerRound ?? (practice ? 5 : 3);
  const build = useMemo(() => deck(params), [params]);
  const [state, set] = useState<Work | null>(null);
  const current = useRef<Work | null>(null);
  const update = (next: Work) => {
    current.current = next;
    set(next);
  };
  const early = useEarlyRound<Question>({
    koda,
    level,
    onComplete,
    build,
    practising: practice,
    resumable: practice,
    totalQuestions: total,
    reactions: true,
    landingMs: 1850,
    demonstration: () => demo(setup.mode ?? 'push'),
    sentence: (q) => line(q, current.current),
    exploring: (q) =>
      !!q.trial && (current.current?.question !== q || !['answer', 'done'].includes(current.current.phase)),
    explain: (q) => {
      const work = current.current?.question === q ? current.current : start(q);
      update({ ...work, note: tips[q.mode] });
      return tips[q.mode];
    },
    words: { watch: labels.watch, yourTurn: labels.turn },
  });
  const { question: q, demo: showDemo, live, round } = early;
  const work = state?.question === q ? state : start(q);
  const { phase, parts, flags, turned, note } = work;
  const investigating = !!q.trial && phase !== 'answer' && phase !== 'done';
  const s = investigating ? q.trial! : q.main;
  const watching = phase === 'running' || phase === 'observe';
  const path = s.mode === 'path';
  const canEdit = live && !watching && phase !== 'done';
  const ready = matchesShape(s, parts) && (s.mode !== 'poles' || turned.length === 2);
  const needFlags = s.mode === 'force' && flags.length < 2;
  const prompt = line(q, state);
  const step = (patch: Partial<Work>) => {
    early.touch();
    update({ ...work, note: '', ...patch });
  };
  const choose = (row: number, n: number) => {
    if (!canEdit) return;
    const next = parts.slice();
    if (path) next.push(n);
    else next[row] = n;
    step({ parts: next });
  };
  useEffect(() => {
    if (!state || state.phase !== 'running' || showDemo) return;
    const timer = window.setTimeout(
      () => {
        if (current.current !== state) return;
        update({ ...state, phase: 'observe' });
        void early.say(observation(state.question.trial!));
      },
      state.question.mode === 'force' ? 1550 : 850,
    );
    return () => clearTimeout(timer);
  }, [state, showDemo, early.say]);
  const act = () => {
    if (!live || phase === 'running' || phase === 'done') return;
    if (phase === 'observe') {
      if (needFlags) return;
      const next = { ...start(q), phase: 'answer' as const, parts: q.initial };
      early.touch();
      update(next);
      void early.say(line(q, next));
      return;
    }
    if (!ready) return;
    if (phase === 'guess') {
      step({ phase: 'running' });
      return;
    }
    if (q.fix && parts.every((p, i) => p === q.initial[i])) {
      step({ note: labels.fix });
      void early.say(labels.fix);
      return;
    }
    const given = answer(s, parts);
    early.touch();
    if (matches(s, parts)) {
      const praise = q.fix ? labels.fixed : round.attempt > 1 ? labels.retry : s.result;
      update({ ...work, phase: 'done', note: praise });
      early.right(given, praise);
    } else early.wrong('check', given);
  };
  const help = () => {
    early.touch();
    if (note && early.replayDemo) {
      early.replayDemo();
      return;
    }
    const text = tips[s.mode];
    round.useSupport('hint', 1);
    update({ ...work, note: text });
    void early.say(text);
  };
  const locked = phase === 'running' || phase === 'done' || (phase === 'observe' ? needFlags : !ready);
  return (
    <EarlyRoundView
      early={{ ...early, showHand: showDemo === 'move' }}
      koda={koda}
      lesson={lesson}
      fallbackTitle="Science Explorers"
      compactPrompt
      totalQuestions={total}
      prompt={prompt}
      watching={prompt}
      move={{ from: slot(path ? 0 : s.target.length - 1, s.target.at(-1)!) }}
    >
      <div className="gs-board">
        <Board
          key={q.id + '-' + s.seed}
          scene={s}
          show={showDemo === 'done' || watching || phase === 'done'}
          parts={showDemo ? example(s, showDemo === 'done') : parts}
          turned={showDemo ? [0, 1] : turned}
          flags={flags}
          choose={canEdit ? choose : undefined}
          turn={canEdit ? (i) => step({ turned: [...turned, i] }) : undefined}
          mark={live && phase === 'observe' ? (i) => step({ flags: [...flags, i] }) : undefined}
        />
        <div role="status" className="gs-message">
          {note ||
            (s.mode === 'poles' && turned.length < 2 && !showDemo
              ? labels.change
              : s.mode === 'path' && q.fix && canEdit
                ? 'Use Undo to change the path.'
                : '')}
        </div>
        <div className="gs-actions">
          {path && (
            <button
              type="button"
              disabled={!canEdit || !parts.length}
              onClick={() => step({ parts: parts.slice(0, -1) })}
            >
              <Undo2 size={19} />
              {labels.undo}
            </button>
          )}
          {!practice && !watching && (
            <button type="button" disabled={!canEdit} onClick={help}>
              {note && early.replayDemo ? (
                <>
                  <RotateCcw size={18} />
                  {labels.replay}
                </>
              ) : (
                <>
                  <LifeBuoy size={18} />
                  {labels.help}
                </>
              )}
            </button>
          )}
          <button className="gs-go" type="button" disabled={!live || locked} data-miss={!!early.shaking} onClick={act}>
            {phase === 'guess' || phase === 'running' ? (
              <>
                <Play size={18} />
                {labels.try}
              </>
            ) : phase === 'observe' ? (
              <>
                {labels.next}
                <ArrowRight size={18} />
              </>
            ) : (
              <>
                <Check size={18} />
                {labels.check}
              </>
            )}
          </button>
        </div>
      </div>
    </EarlyRoundView>
  );
}
function matchesShape(s: Scene, parts: number[]) {
  return parts.length === s.target.length && parts.every((p) => p >= 0);
}
export const worksheet: WorksheetSource<Params> = {
  build(params, index, _seen, memory) {
    if (index === 0) return demo(params.question?.mode ?? params.mode ?? 'push');
    memory.current ??= deck(params);
    return memory.current(index);
  },
  prompt: (q: Question) => q.prompt,
  printed: (q: Question) => ({
    text: q.prompt + (q.mode === 'path' ? ' Draw the route.' : ' Circle your answers.'),
    answer:
      q.mode === 'path'
        ? q.main.target.map((v) => 'row ' + (Math.floor(v / 3) + 1) + ', column ' + ((v % 3) + 1)).join(' / ')
        : q.expected,
  }),
  method: (q: Question) => [tips[q.mode]],
  figure: (q: Question) => (
    <div className="gs-board gs-paper">
      <Board scene={q.main} parts={q.initial} turned={[]} flags={[]} show={false} />
    </div>
  ),
};
