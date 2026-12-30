import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, LifeBuoy, RotateCcw, Undo2, Volume2 } from 'lucide-react';
import type { ActivityProps, WorksheetSource } from '../types';
import { EarlyRoundView, useEarlyRound } from '../kit/early';
import { LetterWord, Picture } from '../kit/early/Picture';
import { choicesFor, deck, demo, face, heardIn, nameOf, right, same, say, speech, spoken, ui, type Params, type Question } from './topics';
import './english.css';
import './board.css';

const spot = (row: number, card: string) => `pick-${row}-${card}`;
/** What is on a card, a tile or a filled place. */
function Face({ card, letters, size = 40 }: { card: string; letters?: boolean; size?: number }) {
  const { pictures, steps, text } = face(card);
  if (letters && /^[a-z]+$/.test(card)) return <LetterWord text={card} height={size} />;
  return (
    <>
      {pictures.length > 0 && (
        <span className="gt-pictures" data-count={pictures.length} data-steps={steps}>
          {pictures.map((name, i) => (
            <span key={i}>
              <Picture name={name} />
              {steps && <b>{i + 1}</b>}
            </span>
          ))}
        </span>
      )}
      {text && <span className="gt-text">{text}</span>}
    </>
  );
}
interface BoardProps {
  q: Question;
  parts: readonly string[];
  /** Puts a card in one part of the answer. Without it, nothing can be tapped. */
  choose?(at: number, card: string): void;
  takeOut?(at: number): void;
  listen?(): void;
  /** On paper: everything the child would hear is written. */
  paper?: boolean;
}
export function Board({ q, parts, choose, takeOut, listen, paper }: BoardProps) {
  const { topic, row, cards } = q;
  const { kind, letters } = topic;
  const story = row.scene ? null : row.story;
  const see = row.see ?? [];
  const long = cards.some((c) => !c.startsWith('*') && c.length > 11);
  const cloze = see.length === 1 && see[0].includes('___') && parts[0];
  const card = (at: number, value: string, i: number) => {
    const on = kind === 'build' ? false : parts[at] === value;
    const left = cards.filter((c) => c === value).length - parts.filter((p) => p === value).length;
    const spent = kind === 'build' && !letters && left <= cards.slice(0, i).filter((c) => c === value).length;
    return (
      <button key={value + i} type="button" className="gt-card" data-early={spot(at, value)} aria-pressed={kind === 'build' ? undefined : on}
        aria-label={nameOf(value)} disabled={!choose || spent} data-spent={spent} onClick={() => choose?.(at, value)}>
        <Face card={value} letters={letters && kind !== 'sort'} />
      </button>
    );
  };
  return (
    <div className="ge-scene gt" data-kind={kind}>
      {row.scene && <div className="gt-see"><Face card={row.scene} /></div>}
      {story && <div className="gt-page">{story.map((line) => <p key={line}>{line}</p>)}</div>}
      {see.length > 0 && (
        <div className="gt-see" data-lines={see.length} data-word={see.length === 1 && !see[0].startsWith('*') && !see[0].includes(' ')}>
          {see.map((s) => s.startsWith('*') ? <Face key={s} card={s} /> : <p key={s}>{cloze ? s.replace('___', parts[0]) : s}</p>)}
        </div>
      )}
      {listen && heardIn(q).length > 0 && (
        <button type="button" className="gt-listen" onClick={listen}><Volume2 size={22} aria-hidden />{ui.listen}</button>
      )}
      {kind === 'pick' && <div className="gt-cards" data-long={long} data-count={cards.length} data-pair={cards.some((c) => face(c).pictures.length > 1)}>{cards.map((c, i) => card(0, c, i))}</div>}
      {(kind === 'sort' || kind === 'make') && row.heads!.map((head, at) => (
        <div className="gt-row" key={head + at}>
          <b className="gt-head">{head}</b>
          <div className="gt-cards" data-count={choicesFor(q, at).length} data-long={kind === 'make' && choicesFor(q, at).some((c) => !c.startsWith('*') && c.length > 11)}>{choicesFor(q, at).map((c, i) => card(at, c, i))}</div>
        </div>
      ))}
      {kind === 'build' && (
        <>
          <ol className="gt-slots" data-letters={letters}>
            {row.answer.map((_, at) => (
              <li key={at}>
                <button type="button" aria-label={parts[at] ? `${at + 1}, ${nameOf(parts[at])}` : `${at + 1}, empty`} data-filled={!!parts[at]} disabled={!takeOut || !parts[at]} onClick={() => takeOut?.(at)}>
                  {parts[at] ? <Face card={parts[at].startsWith('*') ? parts[at].split(':')[0] : parts[at]} letters={letters} size={44} /> : <span aria-hidden>{at + 1}</span>}
                </button>
              </li>
            ))}
          </ol>
          <div className="gt-cards gt-bank" data-letters={letters} data-named={cards.some((c) => c.includes(':'))} data-count={cards.length}>{cards.map((c, i) => card(0, c, i))}</div>
        </>
      )}
      {kind === 'count' && (
        <>
          <div className="gt-dots" role="img" aria-label={`${parts.length}`}>{parts.map((_, i) => <i key={i} />)}</div>
          {!paper && <button type="button" className="gt-card gt-add" data-early={spot(0, 'dot')} disabled={!choose || parts.length >= 6} onClick={() => choose?.(0, 'dot')}><i aria-hidden />{ui.add}</button>}
        </>
      )}
    </div>
  );
}

interface Work { question: Question; parts: readonly string[]; note: string; done: boolean }
/** Koda's turn: everything but the last part, which the hand brings. */
const shown = (q: Question, done: boolean) => (done ? q.row.answer : q.topic.kind === 'count' ? q.row.answer.slice(1) : q.row.answer.map((a, i) => (i === q.row.answer.length - 1 ? '' : a)));

export function LessonBoard({ params, level, koda, onComplete, lesson }: ActivityProps<Params>) {
  const setup = { ...params, ...params.question };
  const practice = !!(setup.practice || lesson?.practice);
  const total = setup.questionsPerRound ?? (practice ? 5 : 3);
  const build = useMemo(() => deck(params), [params]);
  const [state, set] = useState<Work | null>(null);
  const latest = useRef<Work | null>(null);
  const update = (next: Work) => { latest.current = next; set(next); };
  const fresh = (q: Question): Work => ({ question: q, parts: q.initial, note: '', done: false });
  const early = useEarlyRound<Question>({
    koda, level, onComplete, totalQuestions: total, practising: practice, resumable: practice, reactions: true, landingMs: 1400, build,
    demonstration: () => demo(setup.topic ?? 'hear-rhyme'),
    sentence: (q) => (q.row === q.topic.rows[0] ? [...speech(q), q.topic.help] : speech(q)),
    explain: (q) => {
      const now = latest.current?.question === q ? latest.current : fresh(q);
      update({ ...now, note: q.topic.help });
      return q.topic.help;
    },
    words: { watch: say.watch, yourTurn: say.turn },
  });
  const { question: q, live, round, demo: showing } = early;
  const work = state?.question === q ? state : fresh(q);
  const { kind, hear } = q.topic;
  const parts = showing ? shown(q, showing === 'done') : work.parts;
  const open = live && !work.done;
  const edit = (next: readonly string[]) => { early.touch(); update({ ...work, parts: next, note: '' }); };
  const choose = (at: number, card: string) => {
    if (!open) return;
    if (kind === 'count') return edit([...parts, card]);
    const next = [...parts];
    const place = kind === 'build' ? next.indexOf('') : at;
    if (place < 0) { early.touch(); update({ ...work, note: ui.takeOut }); return; }
    next[place] = card;
    edit(next);
    if (hear) void early.say(spoken(card));
  };
  const undo = () => {
    if (!open) return;
    if (kind === 'count') return edit(parts.slice(0, -1));
    const last = parts.findLastIndex(Boolean);
    edit(parts.map((p, i) => (i === last ? '' : p)));
  };
  const ready = open && parts.length > 0 && parts.every(Boolean) && !(q.fix && same(parts, q.initial));
  const check = () => {
    if (!ready) return;
    early.touch();
    const given = parts.map(nameOf).join(q.topic.letters ? '' : ', ');
    if (right(q, parts)) {
      const praise = kind === 'make' ? say.make : q.fix ? say.fixed : round.attempt > 1 ? say.keep : say[kind];
      update({ ...work, done: true, note: praise });
      early.right(given, praise);
    } else early.wrong('check', given);
  };
  const help = () => {
    early.touch();
    if (work.note === q.topic.help && early.replayDemo) { early.replayDemo(); return; }
    round.useSupport('hint', 1);
    update({ ...work, note: q.topic.help });
    void early.say(q.topic.help);
  };
  // A new question starts at its top, however far the last one was scrolled.
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { top.current?.scrollIntoView?.({ block: 'nearest' }); }, [q.id]);
  const last = q.row.answer.length - 1;
  const mend = q.fix && open ? (kind === 'build' ? ui.takeOut : kind === 'count' ? ui.undoDots : ui.change) : '';
  return (
    <EarlyRoundView early={{ ...early, showHand: showing === 'move' }} koda={koda} lesson={lesson} fallbackTitle="English Builders" compactPrompt
      totalQuestions={total} prompt={q.prompt} watching={q.prompt} spoken={speech(q)} move={{ from: spot(kind === 'sort' || kind === 'make' ? last : 0, q.row.answer[last]) }}>
      <div className="ge-board" ref={top}>
        <Board q={q} parts={parts} choose={open ? choose : undefined} takeOut={open ? (at) => edit(parts.map((p, i) => (i === at ? '' : p))) : undefined}
          listen={open ? () => { early.touch(); void early.say(heardIn(q)); } : undefined} />
        <div className="ge-note" role="status">{work.note || mend}</div>
        <div className="ge-row ge-actions">
          {(kind === 'build' || kind === 'count') && (
            <button type="button" aria-label={ui.undo} disabled={!open || !parts.some(Boolean)} onClick={undo}><Undo2 /></button>
          )}
          {!practice && (
            <button type="button" disabled={!open} onClick={help}>
              {work.note === q.topic.help && early.replayDemo ? <><RotateCcw size={18} />{ui.replay}</> : <><LifeBuoy size={18} />{ui.help}</>}
            </button>
          )}
          <button type="button" className="ge-check" data-missed={!!early.shaking} disabled={!ready} onClick={check}><Check size={20} />{ui.check}</button>
        </div>
      </div>
    </EarlyRoundView>
  );
}

const PAPER = { pick: 'Circle the answer.', build: 'Write the parts in order.', sort: 'Circle one for each.', count: 'Draw the dots.', make: 'Circle your ideas, then write them.' } as const;
export const worksheet: WorksheetSource<Params> = {
  build(params, index, _seen, memory) {
    if (index === 0) return demo(params.question?.topic ?? params.topic ?? 'hear-rhyme');
    memory.current ??= deck(params);
    return memory.current(index);
  },
  prompt: (q: Question) => q.prompt,
  printed: (q: Question) => {
    const aloud = [...(q.row.scene ? q.row.story! : []), ...(q.row.say ?? [])];
    return {
      text: [...(aloud.length ? [`A grown-up reads: ${aloud.join(' ')}`] : []), q.prompt, PAPER[q.topic.kind]].join(' '),
      answer: q.topic.kind === 'count' ? String(q.row.answer.length) : q.topic.kind === 'make' ? 'Any idea is good.' : q.expected,
    };
  },
  method: (q: Question) => [q.topic.help],
  figure: (q: Question) => <div className="ge-board ge-paper gt-paper"><Board q={q} parts={q.initial} paper /></div>,
};
