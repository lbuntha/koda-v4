import { useMemo, useRef } from 'react';
import { Undo2, Volume2, Check, PencilLine } from 'lucide-react';
import type { ActivityProps, WorksheetSource } from '../types';
import { CheckButton, GuidedView, Press, QUIET, useGuided } from '../kit/early';
import { Picture } from '../kit/early/Picture';
import { useT } from '../../lib/i18n';
import { skillLocales } from '../kit/i18n';
import {
  correct,
  deck,
  initial,
  numberNeeded,
  ready,
  select,
  setupOf,
  solution,
  type Params,
  type Question,
  type Response,
} from './round';
import './workshop.css';

const { t: tx } = skillLocales('grade2-english');
const direction = (q: Question) => (q.challenge ? tx('challenge') : tx(`lessons.${q.topic}.audioPrompt`));
const tip = (q: Question) => tx(`lessons.${q.topic}.kidTip`);
const instruction = (q: Question) => (q.repair ? tx('fix') + ' ' + direction(q) : direction(q));
const speech = (q: Question) => {
  const lines = q.repair ? [tx('fix'), direction(q)] : [direction(q)];
  if (q.listen) lines.push(q.listen);
  return lines;
};
const demo = (q: Question, done: boolean) => {
  const r = solution(q);
  if (done) return r;
  return q.mode === 'spell'
    ? { ...r, typed: r.typed.slice(0, -1) }
    : { ...r, selected: r.selected.slice(0, -1) };
};

function Source({ q }: { q: Question }) {
  return (
    <>
      {q.image && <Picture name={q.image} className="mx-auto h-24 w-24 object-contain" />}
      {q.branches && (
        <div className="g2e-map">
          {q.branches.map((part, i) => (
            <span key={part}>
              {i ? 'B' : 'A'} · {part}
            </span>
          ))}
        </div>
      )}
      {q.page && (
        <div className="whitespace-pre-line text-balance text-center text-xl font-bold leading-relaxed sm:text-2xl">
          {q.page}
        </div>
      )}
      {q.table && (
        <table className="mx-auto text-center text-xl">
          <tbody>
            {q.table.map((row, i) => (
              <tr key={i}>
                {row.map((cell) =>
                  i ? (
                    <td className="border border-current px-5" key={cell}>
                      {cell}
                    </td>
                  ) : (
                    <th className="px-5" key={cell}>
                      {cell}
                    </th>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

// The draft is deliberately local. Only the closed companion check reaches the tracker.
function Compose({
  prompt,
  shared,
  confirm,
  draft,
  setDraft,
  live,
}: {
  prompt: string;
  shared: boolean;
  confirm(): void;
  draft: string;
  setDraft(value: string): void;
  live: boolean;
}) {
  return (
    <div className="space-y-2">
      <p className="font-semibold" lang="en">
        {prompt}
      </p>
      <textarea
        className="g2e-entry"
        rows={2}
        lang="en"
        value={draft}
        placeholder={tx('write')}
        aria-label={tx('write')}
        disabled={!live}
        onChange={(e) => {
          setDraft(e.target.value);
        }}
      />
      <div className="text-sm">{tx('observe')}</div>
      <Press
        name="shared"
        disabled={!live}
        pressed={shared}
        onClick={confirm}
        className="g2e-option inline-flex items-center gap-2"
      >
        {shared ? <Check /> : <PencilLine />}
        {tx('own')}
      </Press>
    </div>
  );
}

export function Workshop({ params, lesson, koda, level, onComplete }: ActivityProps<Params>) {
  useT();
  const setup = setupOf(params);
  const practising = Boolean(setup.practice || lesson?.practice);
  // A locale switch can replace the lesson object without changing its settings.
  const config = JSON.stringify(setup);
  const build = useMemo(() => deck(JSON.parse(config) as Params), [config]);
  const g = useGuided<Question, Response>({
    koda,
    level,
    onComplete,
    practising,
    total: setup.questionsPerRound ?? (practising ? 8 : 5),
    words: { watch: tx('watch'), yourTurn: tx('turn') },
    build,
    demonstration: () => build(0),
    start: initial,
    example: demo,
    say: speech,
    how: tip,
    finishEarly: !practising && !setup.seed && setup.finishEarly === true,
  });
  const { question: q, work, early, live, solved } = g;
  const submitting = useRef<Response | null>(null);
  function change(update: (r: Response) => Response) {
    submitting.current = null;
    g.move(update);
  }
  const submit = () => {
    if (!live || !ready(q, work) || submitting.current === work) return;
    submitting.current = work;
    early.touch();
    // Never pass typed text to learning events, even on an incorrect spelling.
    const given = work.selected.map((value) => q.choices.indexOf(value) + 1).join(',') || 'spelling';
    if (correct(q, work))
      g.right(given, tx(q.mode === 'mark' ? 'proof' : q.mode === 'order' ? 'build' : 'praise'));
    else g.wrong('check', given, tip(q));
  };
  const undo = () =>
    change((r) =>
      r.selected.length ? { ...r, selected: r.selected.slice(0, -1) } : { ...r, typed: r.typed.slice(0, -1) },
    );
  const hand = q.mode === 'spell' ? 'entry' : 'choice-' + q.choices.indexOf(q.answer.at(-1)!);
  return (
    <GuidedView
      guided={g}
      lesson={lesson}
      title="English Builders"
      helpLabel={tx('help')}
      compact
      prompt={instruction(q)}
      spoken={speech(q)}
      neutralReplay
      tap={hand}
    >
      <div className="g2e-board mx-auto w-full max-w-2xl space-y-3 text-ink">
        <div className="g2e-page space-y-3">
          <div lang="en" key={q.id} className="g2e-source">
            <Source q={q} />
          </div>
          {q.listen && (
            <div className="text-center">
              <Picture name="ear" className="mx-auto mb-3 h-20 w-20 object-contain" />
              <Press
                name="word"
                disabled={!live || !koda.speech.isEnabled() || !koda.config.isEnabled('audio_speech', true)}
                className="mx-auto inline-flex items-center gap-2 bg-violet-700 px-5 font-bold text-white"
                onClick={() => {
                  early.touch();
                  void early.say(q.listen!);
                }}
              >
                <Volume2 />
                {tx('listen')}
              </Press>
              {(!koda.speech.isEnabled() ||
                !koda.config.isEnabled('audio_speech', true) ||
                typeof window === 'undefined' ||
                !window.speechSynthesis) && (
                <p>
                  {tx('adult')} {q.source}
                </p>
              )}
            </div>
          )}
          {!early.demo && q.write && (
            <Compose
              key={q.id}
              prompt={q.write}
              live={live}
              shared={work.shared}
              draft={work.draft ?? ''}
              setDraft={(draft) => change((r) => ({ ...r, draft, shared: false }))}
              confirm={() => change((r) => ({ ...r, shared: !r.shared }))}
            />
          )}
          {q.mode === 'spell' && (
            <input
              lang="en"
              data-early="entry"
              className="g2e-entry text-center"
              aria-label={tx('answer')}
              placeholder={tx('answer')}
              disabled={!live}
              autoCorrect="off"
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              value={work.typed}
              onChange={(e) => {
                const typed = e.target.value;
                change((r) => ({ ...r, typed }));
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) submit();
              }}
            />
          )}
          {q.mode === 'order' && (
            <div className="g2e-tray" aria-live="polite" lang="en">
              {work.selected.length
                ? work.selected.join(q.listen && q.topic.startsWith('e04') && !q.challenge ? '' : ' ')
                : '…'}
            </div>
          )}
          {!!q.choices.length && (
            <div className="flex flex-wrap justify-center gap-2" lang="en">
              {q.choices.map((text, i) => {
                const at = work.selected.indexOf(text);
                return (
                  <Press
                    key={text}
                    name={'choice-' + i}
                    className={`g2e-option ${text.length > 25 || (!q.branches && q.choices.some((c) => c.length > 25)) ? 'w-full text-left' : ''}`}
                    disabled={!live}
                    pressed={at >= 0}
                    onClick={() => change((r) => ({ ...r, selected: select(q, r.selected, text) }))}
                  >
                    {q.mode === 'order' && at >= 0 && (
                      <span className="mr-2 inline-block rounded-full bg-violet-700 px-2 text-sm text-white">
                        {at + 1}
                      </span>
                    )}
                    {text}
                  </Press>
                );
              })}
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <Press
            name="undo"
            label={tx('undo')}
            disabled={!live || (!work.selected.length && !work.typed)}
            onClick={undo}
            className={`grid size-14 place-items-center ${QUIET}`}
          >
            <Undo2 />
          </Press>
          {numberNeeded(q) > 1 && (
            <span className="font-bold tabular-nums">
              {work.selected.length} / {numberNeeded(q)}
            </span>
          )}
          <CheckButton
            label={tx('check')}
            disabled={!live || solved || !ready(q, work)}
            onClick={submit}
            shaking={early.shaking}
          />
        </div>
      </div>
    </GuidedView>
  );
}

export const worksheet: WorksheetSource<Params> = {
  build(params, index, _seen, memory) {
    memory.current ??= deck(params, true);
    return memory.current(index);
  },
  prompt: direction,
  printed: (q: Question) => ({
    text: [direction(q), q.listen && tx('adult') + ' ' + q.source, q.write].filter(Boolean).join(' '),
    answer: [q.listen, q.expected].filter(Boolean).join(' → '),
  }),
  method: (q: Question) => [tip(q)],
  figure: (q: Question) => (
    <div className="space-y-2">
      <Source q={q} />
      <p>{q.choices.join('   /   ')}</p>
      <div className="h-10 border-b border-black" />
    </div>
  ),
};
