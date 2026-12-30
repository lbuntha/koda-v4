import { useMemo, useState, useRef } from 'react';
import { Check, LifeBuoy, RotateCcw, Undo2 } from 'lucide-react';
import { useT } from '../../lib/i18n';
import type { ActivityProps, WorksheetSource } from '../types';
import { EarlyRoundView, useEarlyRound } from '../kit/early';
import { t } from './questions';
import {
  type Params,
  type Task,
  answerText,
  buildDeck,
  canMove,
  current,
  direction,
  matches,
  say,
  speech,
  task,
} from './activities';
import { ExploreBoard } from './ExploreBoard';
import './world.css';
import './explore.css';
interface Work {
  q: Task;
  parts: string[];
  note: string;
}
export function Explore({
  params,
  level,
  koda,
  lesson,
  onComplete,
}: ActivityProps<Params>) {
  useT();
  const cfg = { ...params, ...params.question };
  const practice = !!(cfg.practice || lesson?.practice),
    total = cfg.questionsPerRound ?? (practice ? 5 : 3);
  const build = useMemo(() => buildDeck(params), [params]);
  const [state, set] = useState<Work | null>(null),
    latest = useRef<Work | null>(null);
  function read(q: Task) {
    return latest.current?.q === q ? latest.current.parts : q.initial;
  }
  function update(q: Task, parts: string[], note = '') {
    latest.current = { q, parts, note };
    set(latest.current);
  }
  const early = useEarlyRound<Task>({
    koda,
    level,
    onComplete,
    build,
    totalQuestions: total,
    practising: practice,
    resumable: practice,
    reactions: true,
    landingMs: 1800,
    demonstration: () => task(cfg.topic ?? 'c02-01', 0),
    sentence: speech,
    explain: (q) => {
      update(q, read(q), say(q.tip));
      return say(q.tip);
    },
    words: { watch: t('watch'), yourTurn: t('yourTurn') },
  });
  const { question: q, round, demo, live } = early;
  const parts = state?.q === q ? state.parts : q.initial,
    note = state?.q === q ? state.note : '';
  function remind(line: string) {
    if (latest.current?.note !== line) void early.say(line);
    update(q, read(q), line);
  }
  function edit(next: string[]) {
    early.touch();
    update(q, next);
  }
  function choose(k: string) {
    const prior = read(q);
    // Several taps can arrive before React paints the next number.
    if (q.amount) {
      const n = Number(prior[0]?.slice(1) ?? 0);
      k = 'n' + Math.min(15, Math.max(0, n + (k === '+' ? 1 : -1)));
    }
    if (q.route) {
      if (!canMove(q, current(q, prior), Number(k)))
        return remind(say(q.kind === 'river' ? 'follow' : 'noCross'));
      edit([...prior, k]);
      return;
    }
    if (q.kind !== 'bridge')
      void early.say(q.prices[k] ? [say(k), say('n' + q.prices[k])] : say(k));
    if (q.target.length === 1) edit([k]);
    else if (prior.includes(k)) edit(prior.filter((v) => v !== k));
    else if (prior.length === q.target.length) remind(say('found'));
    else edit([...prior, k]);
  }
  const ready = q.route ? parts.length > 0 : parts.length === q.target.length;
  function check() {
    if (!live || !ready) return;
    const given = parts.join(',');
    if (q.fix && given === q.initial.join(','))
      return remind(say(q.route ? 'complete' : 'fix'));
    if (q.route && !matches(q, parts))
      return remind(say(q.kind === 'river' ? 'follow' : 'route'));
    early.touch();
    if (!matches(q, parts)) {
      early.wrong('check', given);
      return;
    }
    const praise = q.fix
      ? t('fixed')
      : round.attempt > 1
        ? t('retry')
        : say(
            q.route
              ? 'path'
              : q.ordered
                ? 'ordered'
                : q.amount
                  ? 'counted'
                  : 'match',
          );
    update(q, parts, praise);
    early.right(given, praise);
  }
  const replay = note === say(q.tip) && early.replayDemo;
  function help() {
    early.touch();
    if (replay) return replay();
    round.useSupport('hint', 1);
    remind(say(q.tip));
  }
  const shown =
    demo === 'done'
      ? q.target
      : demo
        ? q.amount
          ? ['n' + (Number(q.target[0].slice(1)) - 1)]
          : q.target.slice(0, -1)
        : parts;
  const prompt =
    (q.fix ? say(q.route ? 'complete' : 'fix') + ' ' : '') + say(q.ask);
  return (
    <EarlyRoundView
      early={{ ...early, showHand: demo === 'move' }}
      koda={koda}
      lesson={lesson}
      fallbackTitle={t('title')}
      compactPrompt
      totalQuestions={total}
      prompt={prompt}
      spoken={speech(q).join(' ')}
      watching={prompt}
      move={{ from: 'wx-' + (q.amount ? 'plus' : q.target.at(-1)) }}
    >
      <div className="we-map wx-board">
        <ExploreBoard
          q={q}
          parts={shown}
          choose={live ? choose : undefined}
          speak={
            live
              ? (lines) => {
                  early.touch();
                  round.useSupport('audio_replay');
                  void early.say(lines);
                }
              : undefined
          }
        />
        <div className="we-note" role="status">
          {note || say(direction(q))}
        </div>
        <div className="we-actions">
          {(q.route || q.target.length > 1) && (
            <button
              type="button"
              disabled={!live || !parts.length}
              onClick={() => edit(parts.slice(0, -1))}
            >
              <Undo2 />
              {t('undo')}
            </button>
          )}
          {!practice && (
            <button type="button" disabled={!live} onClick={help}>
              {replay ? <RotateCcw /> : <LifeBuoy />}
              {t(replay ? 'replay' : 'help')}
            </button>
          )}
          <button type="button" disabled={!ready || !live} onClick={check}>
            <Check />
            {t('check')}
          </button>
        </div>
      </div>
    </EarlyRoundView>
  );
}
export const paper: WorksheetSource<Params> = {
  build(params, index, _seen, memory) {
    const cfg = params.question ?? params;
    if (!index) return task(cfg.topics?.[0] ?? cfg.topic ?? 'c02-01', 0);
    memory.current ??= buildDeck(params);
    return memory.current(index);
  },
  prompt: (q: Task) => q.prompt,
  printed: (q: Task) => ({
    text:
      q.prompt +
      ' ' +
      say(
        q.ordered
          ? 'paperOrder'
          : q.route
            ? 'readRoute'
            : q.amount
              ? 'enter'
              : 'mark',
      ),
    answer:
      (q.route || q.kind === 'budget' ? say('example') + ' ' : '') +
      answerText(q),
  }),
  method: (q: Task) => [say(q.tip)],
  figure: (q: Task) => (
    <div className="we-map we-paper wx-board">
      <ExploreBoard q={q} parts={q.initial} paper />
    </div>
  ),
};
