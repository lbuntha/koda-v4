import { useMemo, useState, useRef, useEffect } from 'react';
import { ArrowRight, Check, LifeBuoy, Undo2, Play, RotateCcw } from 'lucide-react';
import type { ActivityProps, WorksheetSource } from '../types';
import { EarlyRoundView, useEarlyRound } from '../kit/early';
import { Board } from './Board';
import { slot } from './slot';
import { isPlain } from './explore';
import { deck, demo, matches, say, text, tip, answer, cardsFor, isTopic, listed } from './questions';
import type { Question, Params, Scene } from './questions';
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
    if (listed(s)) parts.pop();
    else parts[parts.length - 1] = -1;
  }
  return parts;
}
/** What Koda says now, as the names of its lines. */
function line(q: Question, state: Work | null) {
  if (q.id.endsWith('-0')) return isTopic(q.mode) ? q.main.ask : ['demo.' + q.mode];
  if (!q.trial) return [...(q.fix ? ['fix'] : []), ...q.main.ask];
  const { phase, parts } = state?.question === q ? state : start(q);
  if (phase === 'guess') return ['guess', ...q.trial.ask];
  if (phase === 'running') return ['watchTest'];
  if (phase === 'observe') return [matches(q.trial, parts) ? 'guessedRight' : 'surprise', q.trial.result];
  return [q.fix ? 'fix' : 'again', ...q.main.ask];
}
/** The same, spoken: with the words the board shows, and what to do next. */
function speech(q: Question, state: Work | null) {
  const keys = line(q, state);
  const asked = state?.question === q && ['answer', 'done'].includes(state.phase) ? q.main : (q.trial ?? q.main);
  const spoken = [...keys];
  if (keys.includes(asked.ask[0])) spoken.push(...asked.words);
  if (q.id.endsWith('-0') && isTopic(q.mode)) spoken.push(tip(q.mode));
  if (keys.includes('result.force') || keys.includes('result.forceSame')) spoken.push('mark');
  return spoken.map((key) => say(key));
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
    sentence: (q) => speech(q, current.current),
    exploring: (q) =>
      !!q.trial && (current.current?.question !== q || !['answer', 'done'].includes(current.current.phase)),
    explain: (q) => {
      const work = current.current?.question === q ? current.current : start(q);
      update({ ...work, note: say(tip(q.mode)) });
      return say(tip(q.mode));
    },
    words: { watch: say('watch'), yourTurn: say('yourTurn') },
  });
  const { question: q, demo: showDemo, live, round } = early;
  const work = state?.question === q ? state : start(q);
  const { phase, parts, flags, turned, note } = work;
  const investigating = !!q.trial && phase !== 'answer' && phase !== 'done';
  const s = investigating ? q.trial! : q.main;
  const watching = phase === 'running' || phase === 'observe';
  const path = listed(s);
  const tray = s.sheet?.kind === 'tray';
  const canEdit = live && !watching && phase !== 'done';
  const ready = matchesShape(s, parts) && (s.mode !== 'poles' || turned.length === 2);
  const needFlags = s.mode === 'force' && flags.length < 2;
  const prompt = text(line(q, state));
  const step = (patch: Partial<Work>) => {
    early.touch();
    update({ ...work, note: '', ...patch });
  };
  const choose = (row: number, n: number) => {
    if (!canEdit) return;
    const next = parts.slice();
    if (tray && next.includes(n)) next.splice(next.indexOf(n), 1);
    else if (path) next.push(n);
    else next[row] = n;
    step({ parts: next });
    // A card with words only is read out, for a child who cannot read it yet.
    const card = s.sheet && cardsFor(s, row)[n];
    if (card && isPlain(card)) void early.say(say('word.' + card));
  };
  useEffect(() => {
    if (!state || state.phase !== 'running' || showDemo) return;
    const timer = window.setTimeout(
      () => {
        if (current.current !== state) return;
        const next = { ...state, phase: 'observe' as const };
        update(next);
        void early.say(speech(next.question, next));
      },
      state.question.mode === 'force' || isTopic(state.question.mode) ? 1550 : 850,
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
      void early.say(speech(q, next));
      return;
    }
    if (!ready) return;
    if (phase === 'guess') {
      step({ phase: 'running' });
      return;
    }
    if (q.fix && parts.every((p, i) => p === q.initial[i])) {
      step({ note: say('fix') });
      void early.say(say('fix'));
      return;
    }
    const given = answer(s, parts);
    early.touch();
    if (matches(s, parts)) {
      const praise = say(q.fix ? 'fixed' : round.attempt > 1 ? 'retry' : s.result);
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
    const hint = say(tip(s.mode));
    round.useSupport('hint', 1);
    update({ ...work, note: hint });
    void early.say(hint);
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
              ? say('change')
              : phase === 'observe' && needFlags
                ? say('mark')
                : path && q.fix && canEdit
                  ? say(tray ? 'takeOut' : s.mode === 'path' ? 'useUndo' : 'undoCards')
                  : '')}
        </div>
        <div className="gs-actions">
          {path && !tray && (
            <button
              type="button"
              disabled={!canEdit || !parts.length}
              onClick={() => step({ parts: parts.slice(0, -1) })}
            >
              <Undo2 size={19} />
              {say('undo')}
            </button>
          )}
          {!practice && !watching && (
            <button type="button" disabled={!canEdit} onClick={help}>
              {note && early.replayDemo ? (
                <>
                  <RotateCcw size={18} />
                  {say('replay')}
                </>
              ) : (
                <>
                  <LifeBuoy size={18} />
                  {say('help')}
                </>
              )}
            </button>
          )}
          <button className="gs-go" type="button" disabled={!live || locked} data-miss={!!early.shaking} onClick={act}>
            {phase === 'guess' || phase === 'running' ? (
              <>
                <Play size={18} />
                {say('try')}
              </>
            ) : phase === 'observe' ? (
              <>
                {say('next')}
                <ArrowRight size={18} />
              </>
            ) : (
              <>
                <Check size={18} />
                {say('check')}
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
    // Paper magnets cannot be turned, so they are drawn turned already.
    text:
      (q.mode === 'poles' ? text([...(q.fix ? ['fix'] : []), 'paper.poles']) : q.prompt) +
      ' ' +
      say(
        q.mode === 'path'
          ? 'paper.route'
          : q.main.sheet?.kind === 'order'
            ? 'paper.order'
            : q.main.sheet?.kind === 'repeat'
              ? 'paper.write'
              : q.main.sheet?.kind === 'cell'
                ? 'paper.mark'
                : 'paper.circle',
      ),
    answer:
      q.mode === 'path'
        ? q.main.target
            .map((v) =>
              say('paper.cell', {
                row: Math.floor(v / 3) + 1,
                column: (v % 3) + 1,
              }),
            )
            .join(' / ')
        : q.expected,
  }),
  method: (q: Question) => [say(tip(q.mode))],
  figure: (q: Question) => (
    <div className="gs-board gs-paper">
      <Board scene={q.main} parts={q.initial} turned={[0, 1]} flags={[]} show={false} />
    </div>
  ),
};
