import { useMemo, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import { useT } from '../../lib/i18n';
import type { ActivityProps, WorksheetSource } from '../types';
import { isPractice } from '../kit/practice';
import { CheckButton, GuidedView, Press, QUIET, useGuided } from '../kit/early';
import { deck, t, type Params, type Card } from './round';
import { adjacent, routeOK, cell } from './maps';
import { priceFor, riel } from './market';
import { BoardView } from './Board';
import { Picture } from '../kit/early/Picture';
import { picturesOf } from './pictures';
import './atlas.css';

export interface Work {
  picks: string[];
  digits: string[];
  path: number[];
  first: number[];
}
function initial(q: Card): Work {
  return { picks: q.initial, digits: [], path: [], first: [] };
}
export function solution(q: Card): Work {
  const picks = q.purchase && !q.multi ? q.answer.slice(0, 1) : q.answer;
  const routes = q.board?.examples ?? [];
  return {
    picks,
    digits: priceFor(q, picks).map(String),
    path: routes.at(-1) ?? [],
    first: routes.length > 1 ? routes[0] : [],
  };
}
// The guided hand adds one note to the amount already on the counter.
function finalNote(change: number) {
  return change % 500 ? 100 : change % 1000 ? 500 : 1000;
}
function model(q: Card, done: boolean) {
  const w = solution(q);
  if (done) return w;
  if (w.path.length) w.path = w.path.slice(0, -1);
  else if (q.kind === 'changeMoney') w.digits = [String(q.values[0] - finalNote(q.values[0]))];
  else if (w.digits.length) w.digits = w.digits.slice(0, -1);
  else w.picks = w.picks.slice(0, -1);
  return w;
}
export function correct(q: Card, w: Work) {
  if (q.board?.examples) {
    if (!routeOK(q.board, w.path)) return false;
    return q.kind !== 'double' || (routeOK(q.board, w.first) && w.path.join() !== w.first.join());
  }
  if (q.purchase && !q.multi) {
    if (w.picks.length !== 1 || !q.answer.includes(w.picks[0])) return false;
  } else if (
    w.picks.length !== q.answer.length ||
    !q.answer.every((v, i) => (q.ordered ? w.picks[i] === v : w.picks.includes(v)))
  )
    return false;
  const values = priceFor(q, w.picks);
  return values.length === w.digits.length && values.every((v, i) => String(v) === w.digits[i]);
}
const direction = (q: Card) =>
  q.kind === 'changeMoney'
    ? t('notes')
    : q.purchase
      ? t(q.purchase.task)
      : q.repair
        ? t('fix')
        : q.board?.examples
          ? t('step')
          : q.ordered
            ? t('order')
            : q.multi
              ? t('all')
              : '';
const speech = (q: Card) => [q.prompt, direction(q)].filter(Boolean);
const printedFor = (q: Card) => ({ text: speech(q).join(' '), answer: q.expected! });
const methodFor = (q: Card) => [q.tip];
const figureFor = (q: Card) => (
  <div className="we-board">
    <BoardView q={q} />
    {q.options.length !== 16 && <p>{q.options.join(' / ')}</p>}
    {q.kind === 'changeMoney' && <p>{t('modelNote')} · 100៛ · 500៛ · 1,000៛</p>}
    {q.initial.length > 0 && <p>{q.initial.join(' · ')}</p>}
    <p>
      {q.fields.map((s) => s + ' ______ ').join(' ')}{' '}
      {q.board?.examples?.map((_, i) => (
        <span key={i}>
          {t('route')} {i + 1} ______________{' '}
        </span>
      ))}
    </p>
    {q.express && <p>{t('free')} __________________</p>}
  </div>
);
export const worksheet: WorksheetSource<Params> = {
  build(params, index, _seen, memory) {
    memory.current ??= deck(params, true);
    return memory.current(index);
  },
  prompt: (q: Card) => q.prompt,
  printed: printedFor,
  method: methodFor,
  figure: figureFor,
};
function Explain({ disabled }: { disabled: boolean }) {
  const [value, setValue] = useState('');
  return (
    <label className="grid gap-1 text-base">
      {t('free')}
      <textarea
        disabled={disabled}
        rows={2}
        maxLength={200}
        className="rounded-xl border border-line bg-surface p-2"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <small>{t('note')}</small>
    </label>
  );
}
export function Atlas({ params, koda, lesson, level, onComplete }: ActivityProps<Params>) {
  useT();
  const setup = { ...params, ...params.question };
  const practising = isPractice(setup) || Boolean(lesson?.practice);
  const config = JSON.stringify(setup);
  const build = useMemo(() => deck(JSON.parse(config)), [config]);
  const g = useGuided<Card, Work>({
    koda,
    level,
    onComplete,
    practising,
    total: practising ? 8 : 5,
    build,
    words: { watch: t('watch'), yourTurn: t('turn') },
    start: initial,
    example: model,
    demonstration: () => build(0),
    say: speech,
    how: (q) => q.tip,
    finishEarly: !!setup.finishEarly && setup.slot4Role === 'repeat' && !setup.seed && !practising,
  });
  const { question: q, work: w, early, live, solved } = g;
  const locked = !live || solved;
  const submitting = useRef<Work | null>(null);
  const board = q.board;
  const walking = board?.start !== undefined;
  const onTile =
    walking || q.options.length === 16
      ? (i: number) =>
          g.move((now) => {
            if (!walking) return { ...now, picks: [cell(i)] };
            if (!adjacent(board!, now.path, i)) return null;
            return { ...now, path: [...now.path, i] };
          })
      : undefined;
  const toggle = (v: string) =>
    g.move((now) => {
      if (q.ordered) {
        if (now.picks.includes(v) || now.picks.length >= q.answer.length) return null;
        return { ...now, picks: [...now.picks, v] };
      }
      if (!q.multi || q.purchase?.none === v) return { ...now, picks: [v] };
      const picks = now.picks.filter((x) => x !== q.purchase?.none);
      return { ...now, picks: picks.includes(v) ? picks.filter((x) => x !== v) : [...picks, v] };
    });
  const first = q.kind === 'double' && !w.first.length;
  const ready = walking
    ? w.path.length > 0
    : (!q.options.length || w.picks.length > 0) &&
      (!q.ordered || w.picks.length === q.answer.length) &&
      q.fields.every((_, i) => !!w.digits[i]);
  const submit = () => {
    if (locked || !ready || submitting.current === w) return;
    submitting.current = w;
    early.step();
    if (first && routeOK(board!, w.path)) {
      g.turn({ ...w, first: w.path, path: [] }, t('nextRoute'));
      return;
    }
    const given = walking
      ? [...w.first, ...w.path].join(',')
      : [...w.picks.map((v) => q.options.indexOf(v) + 1), ...w.digits].join(',');
    if (correct(q, w)) g.right(given, t(early.round.attempt > 1 ? 'retry' : 'praise'));
    else g.wrong('check', given, q.tip);
  };
  // Cards above already show the goods.
  const shown = q.images.length ? undefined : picturesOf(q.options);
  const demo = solution(q);
  const money = q.kind === 'changeMoney';
  const tap = money
    ? 'note-' + finalNote(q.values[0])
    : walking
      ? 'tile-' + demo.path.at(-1)
      : q.fields.length
        ? 'entry-' + (q.fields.length - 1)
        : q.options.length === 16
          ? 'tile-' + q.options.indexOf(demo.picks[0])
          : 'option-' + q.options.indexOf(demo.picks.at(-1)!);
  return (
    <GuidedView
      guided={g}
      lesson={lesson}
      title="World Explorers"
      helpLabel={t('help')}
      compact
      prompt={q.prompt}
      spoken={speech(q)}
      neutralReplay
      tap={tap}
    >
      <div className="we-board mx-auto grid w-full max-w-2xl gap-3 text-ink" key={q.id}>
        <BoardView q={q} picks={w.picks} path={w.path} onPick={locked ? undefined : onTile} />
        {direction(q) && <p className="text-center font-bold">{direction(q)}</p>}
        {w.first.length > 0 && (
          <div className="text-center font-bold">
            {t('route')} 1 · {w.first.map(cell).join(' → ')}
          </div>
        )}
        {q.ordered && (
          <div className="text-center font-bold" aria-live="polite">
            {w.picks.join(' → ') || '…'}
          </div>
        )}
        {q.options.length !== 16 && q.options.length > 0 && (
          <div className={q.purchase ? 'we-pairs' : 'flex flex-wrap justify-center gap-2'}>
            {q.options.map((v, i) => (
              <Press
                key={v}
                className={'we-choice' + (shown ? ' we-picture' : '')}
                pressed={w.picks.includes(v)}
                name={'option-' + i}
                disabled={locked}
                onClick={() => toggle(v)}
              >
                {shown && <Picture name={shown[i]} className="mx-auto size-16 object-contain" />}
                {v}
              </Press>
            ))}
          </div>
        )}
        {money && (
          <div className="we-notes">
            {[100, 500, 1000].map((note) => (
              <Press
                key={note}
                name={'note-' + note}
                disabled={locked}
                className="we-choice"
                onClick={() =>
                  g.move((now) => {
                    const sum = Number(now.digits[0] || 0) + note;
                    return sum <= 10000 ? { ...now, digits: [String(sum)] } : null;
                  })
                }
              >
                {riel(note)}
              </Press>
            ))}
            <Press
              name="clear"
              disabled={locked}
              className="we-choice"
              label={t('clear')}
              onClick={() => g.move((now) => ({ ...now, digits: [] }))}
            >
              <Undo2 size={18} />
            </Press>
          </div>
        )}
        {q.fields.length > 0 && (
          <div className="flex flex-wrap justify-center gap-3">
            {q.fields.map((v, i) => (
              <label key={i} className="font-bold">
                {v}
                <input
                  inputMode="numeric"
                  className="we-entry"
                  data-early={'entry-' + i}
                  disabled={locked}
                  autoComplete="off"
                  maxLength={5}
                  readOnly={money}
                  value={w.digits[i] ?? ''}
                  onChange={(e) => {
                    const value = e.target.value
                      .replace(/[០-៩]/g, (x) => String(x.charCodeAt(0) - 0x17e0))
                      .replace(/\D/g, '')
                      .replace(/^0+(?=\d)/, '');
                    g.move((now) => ({
                      ...now,
                      digits: q.fields.map((_, k) => (k === i ? value : (now.digits[k] ?? ''))),
                    }));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submit();
                  }}
                />
              </label>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          {(walking || q.ordered) && (
            <Press
              className={'grid size-14 place-items-center ' + QUIET}
              name="undo"
              label={t('undo')}
              disabled={locked || !(w.path.length || w.picks.length || w.first.length)}
              onClick={() =>
                g.move((now) =>
                  walking
                    ? now.path.length
                      ? { ...now, path: now.path.slice(0, -1) }
                      : { ...now, path: now.first, first: [] }
                    : { ...now, picks: now.picks.slice(0, -1) },
                )
              }
            >
              <Undo2 />
            </Press>
          )}
          <CheckButton
            label={t(first ? 'next' : 'check')}
            shaking={early.shaking}
            disabled={locked || !ready}
            onClick={submit}
          />
        </div>
        {/* Optional, so it waits below the button. */}
        {q.express && !early.demo && <Explain disabled={locked} />}
      </div>
    </GuidedView>
  );
}
