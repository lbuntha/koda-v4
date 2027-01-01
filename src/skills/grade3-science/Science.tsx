import { useMemo, useRef } from 'react';
import { Undo2 } from 'lucide-react';
import { useT } from '../../lib/i18n';
import type { ActivityProps, WorksheetSource } from '../types';
import { CheckButton, GuidedView, Press, useGuided } from '../kit/early';
import { Picture } from '../kit/early/Picture';
import { isPractice } from '../kit/practice';
import { Model } from './Model';
import { deck, t, type Params, type Question } from './round';
import './lab.css';

export interface Work {
  picks: string[];
  guess?: string;
  again?: string;
  run: number;
  proof: number[];
  height: number;
  rejected: number[];
  inspected: string[];
}
function start(q: Question): Work {
  return {
    picks: [],
    proof: [-1, -1],
    run: 0,
    height: q.topic === 's01-05' ? (q.trial?.height ?? 0) + 1 : (q.trial?.height ?? 0),
    rejected: [],
    inspected: [],
  };
}
export function example(q: Question, done: boolean): Work {
  return {
    ...start(q),
    height: q.trial?.height ?? 0,
    picks: done ? q.solution : q.solution.slice(0, -1),
    guess: 'A',
    again: 'B',
    run: q.trial ? 4 : 0,
    proof: [0, 0],
  };
}
export function correct(q: Question, w: Work) {
  if (
    q.trial &&
    (!w.guess ||
      !w.again ||
      w.run !== 4 ||
      w.proof.length !== 2 ||
      w.proof[0] !== w.proof[1] ||
      ![0, 1, 2].includes(w.proof[0]) ||
      w.height !== (q.trial.height ?? 0))
  )
    return false;
  return (
    w.picks.length === q.solution.length &&
    q.solution.every((v, i) => (q.ordered ? w.picks[i] === v : w.picks.includes(v)))
  );
}
const direction = (q: Question) => (q.ordered ? t('order') : q.solution.length > 1 ? t('both') : '');
const walk = (q: Question) => [
  'inspect',
  ...q.rows.map((_, i) => 'row-' + i),
  ...(q.trial ? ['setup-0', 'setup-1'] : []),
];
const say = (q: Question) => [q.prompt, q.trial ? t('guess') : direction(q)].filter(Boolean);
function Evidence({ q }: { q: Question }) {
  return (
    <>
      {q.pictures && (
        <div className="lab3-flex">
          {q.pictures.map((pic, i) => (
            <div key={pic}>
              <Picture name={pic} className="size-20 object-contain" />
              {'ABC'[i]}
            </div>
          ))}
        </div>
      )}
      {q.bars && (
        <div className="lab3-bars">
          {q.bars.map((v, i) => (
            <div key={i}>
              <span>{v}</span>
              <i style={{ height: (50 * v) / Math.max(...q.bars!) }} />
              {q.bars!.length === 7 ? i + 1 : q.rows[i][0]}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
const printedFor = (q: Question) => ({
  text: [q.prompt, direction(q), q.trial ? t('fold') : ''].filter(Boolean).join(' '),
  answer:
    q.expected! + (q.trial ? ' · ' + q.trial.samples.map((v) => v.slice(0, 3).join(' / ')).join(' · ') : ''),
});
const figureFor = (q: Question) => (
  <div className="lab3">
    <b>{t('model')}</b>
    {!q.pictures && <Model q={q} height={q.trial?.height} print />}
    {q.clue}
    <Evidence q={q} />
    {q.rows.map((v, i) => (
      <div key={i}>{v.join(' · ')}</div>
    ))}
    {q.plot && <p>cm · □ □ □ □ / 1–4 s</p>}
    {q.trial && (
      <>
        <p>{t('guess')} ______</p>
        {q.trial.labels.map((v, i) => (
          <p key={i}>
            {'AB'[i]} · {v} · {q.trial!.samples[i].slice(0, 3).join(' / ')} {q.trial!.unit}
          </p>
        ))}
        <p>{t('again')} ______</p>
        <p>{t('conclude')}</p>
      </>
    )}
    {!q.plot && q.choices.join(' / ')} __________
  </div>
);
export const worksheet: WorksheetSource<Params> = {
  build(params, index, _seen, memory) {
    memory.current ??= deck(params, true);
    return memory.current(index);
  },
  prompt: (q: Question) => q.prompt,
  printed: printedFor,
  method: (q: Question) => [q.tip],
  figure: figureFor,
};
export function Science({ params, koda, lesson, level, onComplete }: ActivityProps<Params>) {
  useT();
  const setup = { ...params, ...params.question },
    practising = isPractice(setup) || !!lesson?.practice;
  const config = JSON.stringify(setup);
  const build = useMemo(() => deck(JSON.parse(config)), [config]);
  const g = useGuided<Question, Work>({
    koda,
    level,
    onComplete,
    practising,
    build,
    total: practising ? 8 : (setup.questionsPerRound ?? 5),
    words: { watch: t('watch'), yourTurn: t('turn') },
    start,
    example,
    walk,
    say,
    how: (q) => q.tip,
    demonstration: () => build(0),
  });
  const { early, work: w, question: q, live, solved } = g;
  const trial = q.trial,
    locked = !live || solved;
  const predicting = !!trial && (w.run === 0 || w.run === 3);
  const final = !trial || w.run === 4;
  const ready = final
    ? w.picks.length === q.solution.length && w.picks.every(Boolean)
    : w.run === 3
      ? !!w.again && w.proof.every((i) => i >= 0)
      : !!w.guess;
  const submitted = useRef<Work | null>(null);
  const status = !trial
    ? direction(q)
    : w.run === 0
      ? t('guess')
      : w.run < 3
        ? t('run')
        : w.run === 3
          ? t('again')
          : t('conclude');
  const select = (v: string) =>
    g.move((now) => {
      if (predicting) return now.run === 0 ? { ...now, guess: v } : { ...now, again: v };
      if (q.ordered) return now.picks.includes(v) ? null : { ...now, picks: [...now.picks, v] };
      if (q.solution.length === 1) return { ...now, picks: [v] };
      return { ...now, picks: now.picks.includes(v) ? now.picks.filter((s) => s !== v) : [...now.picks, v] };
    });
  const submit = () => {
    if (!ready || locked || submitted.current === w) return;
    submitted.current = w;
    if (trial && !final) {
      if (trial.height && trial.height !== w.height) {
        g.move((now) => ({ ...now, rejected: [...new Set([...now.rejected, now.height])] }));
        if (!practising) g.remind(t('match'));
        return;
      }
      if (w.run === 3 && w.proof[0] !== w.proof[1]) {
        g.move((now) => ({ ...now, proof: [-1, -1] }));
        if (!practising) g.remind(t('proof'));
        return;
      }
      const run = w.run + 1;
      if (practising) g.move((now) => ({ ...now, run }));
      else g.turn({ ...w, run }, t(run === 4 ? 'conclude' : run === 3 ? 'again' : 'run'));
      return;
    }
    early.step();
    const given =
      w.picks.map((v) => (q.numeric || q.plot ? v : q.choices.indexOf(v) + 1)).join(',') +
      (trial ? '/' + w.proof.join(',') : '');
    if (correct(q, w)) g.right(given, t(early.round.attempt > 1 ? 'retry' : 'praise'));
    else g.wrong('check', given, q.tip);
  };
  const inspect = (name: string, parts: string[]) => (
    <Press
      name={name}
      key={name}
      disabled={locked}
      className="lab3-line"
      pressed={w.inspected.includes(name)}
      onClick={() =>
        g.move((now) => ({
          ...now,
          inspected: now.inspected.includes(name)
            ? now.inspected.filter((s) => s !== name)
            : [...now.inspected, name],
        }))
      }
    >
      {parts.map((v, i) => (
        <span key={i}>{v}</span>
      ))}
    </Press>
  );
  return (
    <GuidedView
      guided={g}
      title="Science Explorers"
      lesson={lesson}
      compact
      helpLabel={t('help')}
      prompt={q.prompt}
      spoken={[q.prompt, status].filter(Boolean)}
      neutralReplay
      tap={q.numeric ? 'entry' : 'choice-' + q.choices.indexOf(q.solution.at(-1)!)}
    >
      <div className="lab3 text-ink" key={q.id}>
        {!q.pictures && !q.bars && !q.plot && <Model q={q} height={w.height} run={w.run} />}
        <Evidence q={q} />
        {inspect('inspect', [t('model'), q.clue].filter(Boolean))}
        {q.plot ? (
          <div className="lab3-flex">{q.rows.map((r, i) => inspect('row-' + i, r))}</div>
        ) : (
          q.rows.map((r, i) => inspect('row-' + i, r))
        )}
        {trial && (
          <>
            <div className="lab3-flex">{trial.labels.map((v, j) => inspect('setup-' + j, ['AB'[j], v]))}</div>
            {trial.height !== undefined && w.run < 3 && (
              <div className="lab3-flex">
                <b>
                  {t('height')} · A {trial.height} cm · B
                </b>
                {[trial.height - 1, trial.height, trial.height + 1].map((v) => (
                  <Press
                    key={v}
                    name={'height-' + v}
                    className="lab3-choice"
                    disabled={locked}
                    pressed={w.height === v}
                    onClick={() => g.move((now) => ({ ...now, height: v }))}
                  >
                    {v}
                  </Press>
                ))}
              </div>
            )}
            {w.rejected.length > 0 && (
              <span>
                {t('reject')} {w.rejected.join(', ')} cm
              </span>
            )}
            {w.run > 0 && (
              <div className="lab3-results">
                <b>{trial.unit}</b>
                {[1, 2, 3, 4].map((n) => (
                  <span key={n}>{n}</span>
                ))}
                {trial.samples.map((values, r) => (
                  <div className="contents" key={r}>
                    <b>{'AB'[r]}</b>
                    {values.map((v, j) => (
                      <Press
                        key={j}
                        className="lab3-choice"
                        name={'read-' + r + '-' + j}
                        disabled={locked || w.run !== 3 || j === 3}
                        pressed={w.proof[r] === j}
                        onClick={() =>
                          g.move((now) => ({ ...now, proof: now.proof.map((a, i) => (i === r ? j : a)) }))
                        }
                      >
                        {j < w.run ? v : '–'}
                      </Press>
                    ))}
                  </div>
                ))}
              </div>
            )}
            {w.run === 3 && <span>{t('proof')}</span>}
          </>
        )}
        {status && <b>{status}</b>}
        {q.ordered && (
          <div className="lab3-flex">
            <span>{w.picks.join(' → ') || '___ → ___'}</span>
            <Press
              name="undo"
              label={t('undo')}
              className="lab3-choice"
              disabled={locked || !w.picks.length}
              onClick={() => g.move((now) => ({ ...now, picks: now.picks.slice(0, -1) }))}
            >
              <Undo2 size={18} />
            </Press>
          </div>
        )}
        {q.plot ? (
          <div className="lab3-plot">
            {q.plot
              .slice()
              .reverse()
              .map((y, i) => (
                <div className="lab3-flex" key={y}>
                  <b>{y}</b>
                  {q.plot!.map((_, x) => (
                    <Press
                      key={x}
                      label={y + ' cm · ' + (x + 1) + ' s'}
                      name={x + 1 + ' s · cm' === q.clue ? 'choice-' + (3 - i) : 'point-' + x + '-' + i}
                      className="lab3-choice"
                      disabled={locked}
                      pressed={w.picks[0] === (x + 1 + ' s · cm' === q.clue ? String(y) : x + ':' + y)}
                      onClick={() => select(x + 1 + ' s · cm' === q.clue ? String(y) : x + ':' + y)}
                    >
                      ·
                    </Press>
                  ))}
                </div>
              ))}
            <div className="lab3-flex">
              <b>cm</b>
              {q.plot.map((_, x) => (
                <b key={x}>{x + 1} s</b>
              ))}
            </div>
          </div>
        ) : q.numeric ? (
          <input
            aria-label={t('unit')}
            data-early="entry"
            inputMode="numeric"
            autoComplete="off"
            maxLength={5}
            disabled={locked}
            value={w.picks[0] ?? ''}
            onChange={(e) => {
              const v = e.target.value
                .replace(/[០-៩]/g, (d) => String(d.charCodeAt(0) - 0x17e0))
                .replace(/\D/g, '')
                .replace(/^0+(?=\d)/, '');
              g.move((now) => ({ ...now, picks: [v] }));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
            }}
          />
        ) : (
          (final || predicting) && (
            <div className="lab3-flex">
              {q.choices.map((v, j) => (
                <Press
                  key={v}
                  name={'choice-' + j}
                  disabled={locked}
                  className="lab3-choice"
                  pressed={predicting ? (w.run ? w.again : w.guess) === v : w.picks.includes(v)}
                  onClick={() => select(v)}
                >
                  {v}
                </Press>
              ))}
            </div>
          )
        )}
        <CheckButton
          disabled={!ready || locked}
          shaking={early.shaking}
          label={t(final ? 'check' : w.run === 3 ? 'next' : 'run')}
          onClick={submit}
        />
      </div>
    </GuidedView>
  );
}
