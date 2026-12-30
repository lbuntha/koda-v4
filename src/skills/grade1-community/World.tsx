import { useMemo, useRef, useState } from 'react';
import { LifeBuoy, Undo2, RotateCcw, Check } from 'lucide-react';
import { useT } from '../../lib/i18n';
import type { ActivityProps, WorksheetSource } from '../types';
import { EarlyRoundView, useEarlyRound } from '../kit/early';
import { Board } from './Board';
import {
  make,
  deck,
  walking,
  neighbor,
  last,
  correct,
  instruction,
  lines,
  t,
  locationName,
  type Question,
  type Params,
} from './questions';
import './world.css';

interface Work {
  question: Question;
  parts: number[];
  note: string;
}
const start = (question: Question): Work => ({
  question,
  parts: question.initial,
  note: '',
});
function speech(q: Question) {
  const keys = instruction(q);
  if (q.mode === 'above' || q.mode === 'between')
    keys.push(...q.clues.map((n) => 'place.' + n));
  if (q.fix)
    keys.push(
      walking(q.mode)
        ? 'undoStep'
        : q.target.length === 1
          ? 'replace'
          : 'remove',
    );
  return lines(keys);
}
export function World({
  params,
  level,
  koda,
  lesson,
  onComplete,
}: ActivityProps<Params>) {
  useT();
  const setup = { ...params, ...params.question };
  const practice = !!(setup.practice || lesson?.practice),
    total = setup.questionsPerRound ?? (practice ? 5 : 3);
  const build = useMemo(() => deck(params), [params]);
  const [state, set] = useState<Work | null>(null);
  // Multiple cells may be crossed between two renders on a touch screen.
  const latest = useRef<Work | null>(null);
  const read = (q: Question) =>
    latest.current?.question === q ? latest.current : start(q);
  function update(next: Work) {
    latest.current = next;
    set(next);
  }
  const early = useEarlyRound<Question>({
    koda,
    level,
    onComplete,
    build,
    totalQuestions: total,
    practising: practice,
    resumable: practice,
    reactions: true,
    landingMs: 1750,
    demonstration: () => make(setup.mode ?? 'above', 0),
    sentence: speech,
    explain: (q) => {
      const note = 'tip.' + q.mode;
      update({ ...read(q), note });
      return t(note);
    },
    words: { watch: t('watch'), yourTurn: t('yourTurn') },
  });
  const { question: q, live, round, demo } = early;
  const { parts, note } = state?.question === q ? state : start(q);
  const route = walking(q.mode),
    prompt = lines(instruction(q)).join(' ');
  function remind(key: string) {
    if (read(q).note !== key) void early.say(t(key));
    update({ ...read(q), note: key });
  }
  function change(parts: number[]) {
    early.touch();
    update({ question: q, parts, note: '' });
  }
  function choose(n: number) {
    const { parts } = read(q);
    if (route) {
      if (n === q.closed && n >= 0) return remind('blocked');
      if (!neighbor(last(q, parts), n)) return remind('adjacent');
      if (parts.length >= (q.mode === 'compass' ? q.target.length : 24))
        return remind('undoStep');
      change([...parts, n]);
    } else if (parts.includes(n)) change(parts.filter((v) => v !== n));
    else if (q.target.length === 1) change([n]);
    else if (parts.length === q.target.length) remind('remove');
    else change([...parts, n]);
  }
  const ready =
    q.mode === 'detour' ? parts.length > 0 : parts.length === q.target.length;
  function check() {
    if (!live || !ready) return;
    const given = parts.join(',');
    if (q.fix && q.initial.join(',') === given) return remind('fix');
    if (q.mode === 'detour' && last(q, parts) !== q.goal)
      return remind('finish');
    early.touch();
    if (correct(q, parts)) {
      const praise = q.fix
        ? 'fixed'
        : round.attempt > 1
          ? 'retry'
          : 'result.' + q.mode;
      update({ ...read(q), note: praise });
      early.right(given, t(praise));
    } else early.wrong('check', given);
  }
  const replay = note === 'tip.' + q.mode && early.replayDemo;
  function help() {
    early.touch();
    if (replay) return replay();
    round.useSupport('hint', 1);
    remind('tip.' + q.mode);
  }
  return (
    <EarlyRoundView
      early={{ ...early, showHand: demo === 'move' }}
      koda={koda}
      lesson={lesson}
      fallbackTitle={t('title')}
      compactPrompt
      totalQuestions={total}
      prompt={prompt}
      watching={prompt}
      spoken={speech(q).join(' ')}
      move={{ from: 'cell-' + q.target.at(-1) }}
    >
      <div className="we-map">
        <Board
          key={q.id}
          q={q}
          parts={
            demo ? (demo === 'done' ? q.target : q.target.slice(0, -1)) : parts
          }
          choose={live ? choose : undefined}
        />
        <div role="status" className="we-note">
          {note ? t(note) : q.fix && route ? t('undoStep') : ''}
        </div>
        <div className="we-actions">
          {route && (
            <button
              type="button"
              disabled={!live || !parts.length}
              onClick={() => change(parts.slice(0, -1))}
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
          <button type="button" disabled={!live || !ready} onClick={check}>
            <Check />
            {t('check')}
          </button>
        </div>
      </div>
    </EarlyRoundView>
  );
}
export const worksheet: WorksheetSource<Params> = {
  build(params, index, _seen, memory) {
    if (index === 0)
      return make(params.question?.mode ?? params.mode ?? 'above', 0);
    memory.current ??= deck(params);
    return memory.current(index);
  },
  prompt: (q: Question) => q.prompt,
  printed: (q: Question) => ({
    text: q.prompt + ' ' + t(walking(q.mode) ? 'paperRoute' : 'paperMark'),
    answer:
      (q.mode === 'detour' ? t('example') + ' ' : '') +
      q.target.map(locationName).join(' / '),
  }),
  method: (q: Question) => [t('tip.' + q.mode)],
  figure: (q: Question) => (
    <div className="we-map we-paper">
      <Board q={q} parts={q.initial} />
    </div>
  ),
};
