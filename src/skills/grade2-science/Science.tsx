import { useMemo, useRef } from 'react';
import { RotateCcw, Undo2 } from 'lucide-react';
import type { ActivityProps, WorksheetSource } from '../types';
import { CheckButton, GuidedView, Press, QUIET, useGuided } from '../kit/early';
import { isPractice } from '../kit/practice';
import { useT } from '../../lib/i18n';
import { deck, t, type Question, type Params } from './round';
import { Evidence, Results } from './Evidence';
import { Picture } from '../kit/early/Picture';
import { picturesOf } from './pictures';
import { ChoiceArt, SOAKS } from './Scenes';
import './science.css';

interface Work {
  picks: string[];
  guess?: string;
  ran: boolean;
  proof?: number;
  replay: number;
  prediction?: string;
  sheets?: number;
}
function initial(q: Question): Work {
  const wrong = q.choices.find((x) => !q.solution.includes(x));
  return { picks: q.repair && wrong ? [wrong] : [], ran: false, replay: 0 };
}
function example(q: Question, done: boolean): Work {
  return {
    picks: done ? q.solution : q.solution.slice(0, -1),
    ran: true,
    proof: q.trial?.evidence,
    replay: 0,
    prediction: 'A',
    sheets: 1,
  };
}
export function correct(q: Question, w: Work) {
  if (q.kind === 'water' && q.trial?.evidence === -1 && !w.prediction) return false;
  if (q.trial && (!w.ran || (q.trial.evidence >= 0 && q.trial.evidence !== w.proof))) return false;
  return (
    w.picks.length === q.solution.length &&
    (q.ordered || q.numeric
      ? q.solution.every((v, i) => w.picks[i] === v)
      : q.solution.every((v) => w.picks.includes(v)))
  );
}
const say = (q: Question) => [
  ...(q.repair ? [t('fix')] : []),
  q.prompt,
  ...(q.kind === 'water' ? [t('fair')] : []),
  ...(q.gap ? [t('gap')] : []),
  ...(q.ordered ? [t('order')] : []),
  ...(q.kind === 'class' ? [t('choose')] : []),
  ...(q.trial ? [t('guess')] : []),
];
const action = (q: Question) => q.trial?.second ?? q.prompt;
// Add one coin of capacity per extra sheet in this paper model only.
function withSheets(q: Question, count: number) {
  if (q.kind !== 'bridge' || !q.trial) return q;
  return {
    ...q,
    clue: t('sheets') + ' ' + count + ' · ' + q.trial.unit + ' ≥ ' + q.trial.results[1],
    trial: { ...q.trial, results: q.trial.results.map((x) => x + count - 1), max: q.trial.max + 2 },
  };
}
const printedFor = (q: Question) => ({
  text: [
    q.prompt,
    q.kind === 'bridge' && withSheets(q, 1).clue,
    q.trial && t('paper'),
    q.trial?.second,
    q.gap && t('gap'),
    q.ordered && t('order'),
  ]
    .filter(Boolean)
    .join(' '),
  answer:
    q.expected +
    (q.trial && q.trial.evidence >= 0 ? ' · ' + q.trial.results[q.trial.evidence] + ' ' + q.trial.unit : ''),
});
const methodFor = (q: Question) => [q.tip];
const figureFor = (q: Question) => (
  <div className="sci-board space-y-2">
    <Evidence q={q} />
    {q.trial && (
      <>
        <p>{q.trial.names.join(' / ')} __________</p>
        <Results q={q} />
      </>
    )}
    <p>{q.choices.join(' / ')}</p>
    <div className="h-9 border-b border-current" />
  </div>
);
export const worksheet: WorksheetSource<Params> = {
  build(params, index, _seen, memory) {
    memory.current ??= deck(params, true);
    return memory.current(index);
  },
  prompt: (q: Question) => q.prompt,
  printed: printedFor,
  method: methodFor,
  figure: figureFor,
};

export function Science({ params, koda, level, onComplete, lesson }: ActivityProps<Params>) {
  useT();
  const setup = { ...params, ...params.question };
  const practising = isPractice(setup) || Boolean(lesson?.practice);
  const config = JSON.stringify(setup);
  const build = useMemo(() => deck(JSON.parse(config)), [config]);
  const g = useGuided<Question, Work>({
    koda,
    level,
    onComplete,
    practising,
    build,
    total: practising ? 8 : 5,
    words: { watch: t('watch'), yourTurn: t('turn') },
    demonstration: () => build(0),
    start: initial,
    example,
    say,
    how: (q) => q.tip,
    finishEarly: !practising && !setup.seed && setup.slot4Role === 'repeat' && !!setup.finishEarly,
  });
  const { work: w, live, solved, early } = g;
  const q = withSheets(g.question, w.sheets ?? 1);
  const submitted = useRef<Work | null>(null);
  const trial = q.trial,
    first = trial && !w.ran;
  const proof = trial && trial.evidence >= 0;
  const secondGuess = trial && !proof && q.kind === 'water' && w.ran;
  const locked = !live || solved;
  const choices = first ? trial.names : q.choices;
  const shown = q.numeric && !first ? undefined : picturesOf(q.topic, choices);
  const direction = first
    ? t('guess')
    : q.trial
      ? action(q)
      : q.ordered
        ? t('order')
        : q.repair
          ? t('fix')
          : q.gap
            ? t('gap')
            : '';
  const ready = first
    ? !!w.guess && (q.kind !== 'bridge' || !!w.sheets)
    : (q.kind === 'class' ? w.picks.length > 0 : w.picks.length === q.solution.length) &&
      w.picks.every(Boolean) &&
      (!proof || w.proof !== undefined) &&
      (!secondGuess || !!w.prediction);
  const toggle = (value: string) =>
    g.move((now) => {
      if (first) return { ...now, guess: value };
      const picked = now.picks;
      if (q.ordered) {
        if (picked.length >= q.solution.length || (q.kind !== 'signal' && picked.includes(value)))
          return null;
        return { ...now, picks: [...picked, value] };
      }
      if (q.solution.length === 1 && q.kind !== 'class') return { ...now, picks: [value] };
      return {
        ...now,
        picks: picked.includes(value) ? picked.filter((v) => v !== value) : [...picked, value],
      };
    });
  const submit = () => {
    if (locked || !ready || submitted.current === w) return;
    submitted.current = w;
    if (first) {
      g.turn({ ...w, ran: true, picks: [] }, action(q));
      return;
    }
    early.step();
    const given =
      w.picks.map((v) => (q.numeric ? v : String(q.choices.indexOf(v) + 1))).join(',') +
      (proof ? '/' + w.proof : '');
    if (correct(q, w)) g.right(given, t(early.round.attempt > 1 ? 'retry' : 'praise'));
    else g.wrong('check', given, q.tip);
  };
  return (
    <GuidedView
      guided={g}
      lesson={lesson}
      title="Science Explorers"
      helpLabel={t('help')}
      compact
      prompt={q.prompt}
      spoken={w.ran && trial ? [q.prompt, action(q), ...(secondGuess ? [t('predictWater')] : [])] : say(q)}
      neutralReplay
      tap={q.numeric ? 'entry' : 'choice-' + q.choices.indexOf(q.solution.at(-1)!)}
    >
      <div key={q.id} className="sci-board mx-auto grid w-full max-w-xl gap-3 text-ink">
        {(!trial || first) && <Evidence q={q} picks={w.picks} />}
        {first && q.kind === 'bridge' && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {t('sheets')}
            {[1, 2, 3].map((n) => (
              <Press
                key={n}
                className="sci-choice"
                name={'sheet' + n}
                pressed={n === w.sheets}
                disabled={locked}
                onClick={() => g.move((now) => ({ ...now, sheets: n }))}
              >
                {n}
              </Press>
            ))}
          </div>
        )}
        {first && q.kind === 'water' && (
          <div className="flex justify-center gap-8">
            {trial.names.map((name, i) => (
              <div key={name} className="text-center font-bold">
                <Picture name={SOAKS[trial.results[i]]} className="mx-auto mb-1 h-16 w-16 object-contain" />
                {name}
              </div>
            ))}
          </div>
        )}
        {direction && (
          <div role="status" className="text-center font-bold">
            {direction}
          </div>
        )}
        {trial && w.ran && (
          <>
            {q.kind === 'bridge' && <p className="text-center font-bold">{q.clue}</p>}
            {proof && !solved && <p className="text-center text-sm">{t('proof')}</p>}
            <Results
              key={w.replay}
              q={q}
              mark={w.proof}
              choose={proof && !locked ? (i) => g.move((now) => ({ ...now, proof: i })) : undefined}
              repeat={solved && !early.demo}
            />
            {secondGuess && (
              <div className="flex flex-wrap items-center justify-center gap-2">
                {t('predictWater')}
                {trial.names.slice(0, 2).map((v) => (
                  <Press
                    key={v}
                    name={'predict-' + v}
                    disabled={locked}
                    className="sci-choice"
                    pressed={w.prediction === v}
                    onClick={() => g.move((now) => ({ ...now, prediction: v }))}
                  >
                    {v}
                  </Press>
                ))}
              </div>
            )}
          </>
        )}
        {q.ordered && <p className="text-center font-bold">{w.picks.join(' → ') || '…'}</p>}
        {q.numeric && !first ? (
          <div className="flex justify-center gap-3">
            {q.solution.map((_, i) => (
              <label key={i} className="font-bold">
                {q.solution.length > 1 ? 'AB'[i] : t('answer')}
                <input
                  type="text"
                  data-early={i ? 'second' : 'entry'}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={3}
                  disabled={locked}
                  className="sci-entry"
                  value={w.picks[i] ?? ''}
                  onChange={(e) => {
                    const value = e.target.value
                      .replace(/[០-៩]/g, (x) => String(x.charCodeAt(0) - 0x17e0))
                      .replace(/[^0-9]/g, '')
                      .replace(/^0+(?=\d)/, '');
                    g.move((now) => ({
                      ...now,
                      picks: q.solution.map((_, k) => (k === i ? value : (now.picks[k] ?? ''))),
                    }));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submit();
                  }}
                />
              </label>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap justify-center gap-2">
            {choices.map((v, i) => (
              <Press
                key={v}
                className={'sci-choice' + (shown ? ' sci-picture' : '')}
                name={'choice-' + i}
                disabled={locked}
                pressed={first ? w.guess === v : w.picks.includes(v)}
                onClick={() => toggle(v)}
              >
                {shown && <Picture name={shown[i]} className="mx-auto h-16 w-16 object-contain" />}
                {!first && <ChoiceArt q={q} value={v} index={i} />}
                {v}
              </Press>
            ))}
          </div>
        )}
        <div className="flex items-center gap-2">
          {trial && w.ran && (
            <Press
              name="replay"
              label={t('replay')}
              className={'grid w-14 place-items-center ' + QUIET}
              disabled={locked}
              onClick={() => g.move((now) => ({ ...now, replay: now.replay + 1 }))}
            >
              <RotateCcw />
            </Press>
          )}
          {q.ordered && (
            <Press
              name="undo"
              label={t('undo')}
              className={'grid w-14 place-items-center ' + QUIET}
              disabled={locked || !w.picks.length}
              onClick={() => g.move((now) => ({ ...now, picks: now.picks.slice(0, -1) }))}
            >
              <Undo2 />
            </Press>
          )}
          <CheckButton
            disabled={locked || !ready}
            label={t(first ? 'try' : 'check')}
            onClick={submit}
            shaking={early.shaking}
          />
        </div>
      </div>
    </GuidedView>
  );
}
