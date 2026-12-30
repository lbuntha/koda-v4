import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Undo2, RotateCcw, LifeBuoy } from 'lucide-react';
import type { ActivityProps, WorksheetSource } from '../types';
import { useEarlyRound, EarlyRoundView } from '../kit/early';
import { LetterWord, Picture } from '../kit/early/Picture';
import { deck, demo, hint, pictureOf, same, say, ui, type Params, type Question } from './questions';
import './english.css';

type Edit = { parts: readonly string[]; selected: number | null };
function start(q: Question): Edit {
  return { parts: q.initial, selected: null };
}
/** Koda's own turn: it lays every tile but the last, one by one, and the hand brings that. */
function show(q: Question, done: boolean, laid: number): Edit {
  if (done) return { parts: q.target, selected: null };
  if (q.initial.length) return { parts: q.initial, selected: wrongAt(q) };
  return { parts: q.target.slice(0, Math.min(laid, q.target.length - 1)), selected: null };
}
const wrongAt = (q: Question) => q.target.findIndex((tile, i) => tile !== q.initial[i]);
const LAY_MS = 700;

/** One tile: a picture to show a story with, or the letters of a sound. */
const Tile = ({ q, value, size }: { q: Question; value: string; size: number }) =>
  q.mode === 'read' ? <Picture name={pictureOf(value)} className="ge-tile-picture" /> : <LetterWord text={value} height={size} />;

export function English({ params, level, koda, onComplete, lesson }: ActivityProps<Params>) {
  const settings = { ...params, ...params.question };
  const practice = !!(settings.practice || lesson?.practice);
  const total = settings.questionsPerRound ?? (practice ? 5 : 3);
  const build = useMemo(() => deck(params), [params]);
  const [message, setMessage] = useState({ id: '', text: '' });
  const tip = useRef({ id: '', text: '' });
  const [success, setSuccess] = useState<Question | null>(null);
  const early = useEarlyRound<Question>({
    koda,
    level,
    onComplete,
    totalQuestions: total,
    practising: practice,
    resumable: practice,
    reactions: true,
    landingMs: 1400,
    build,
    demonstration: () => demo(settings.mode ?? 'build'),
    sentence: (q) => q.spoken,
    explain: (q) => {
      const text = tip.current.id === q.id ? tip.current.text : q.how;
      setMessage({ id: q.id, text });
      return text;
    },
    words: { watch: say.watch, yourTurn: say.turn },
  });
  const { question: q, live, round } = early;
  const [history, setHistory] = useState<{ id: string; edits: Edit[] }>({ id: '', edits: [] });
  const edits = history.id === q.id ? history.edits : [];
  const [laid, setLaid] = useState(0);
  useEffect(() => {
    if (early.demo !== 'look') return undefined;
    setLaid(0);
    const id = window.setInterval(() => setLaid((n) => n + 1), LAY_MS);
    return () => window.clearInterval(id);
  }, [early.demo]);
  const work = early.demo ? show(q, early.demo === 'done', early.demo === 'look' ? laid : q.target.length) : (edits.at(-1) ?? start(q));
  const solved = early.demo === 'done' || success === q;
  const repairing = q.initial.length > 0;
  const reading = q.mode === 'read';
  const note = message.id === q.id ? message.text : '';
  const speak = (text: string) => {
    setMessage({ id: q.id, text });
    void early.say(text);
  };
  const touch = () => {
    early.touch();
    tip.current = { id: '', text: '' };
    setMessage({ id: '', text: '' });
  };
  const save = (next: Edit) => {
    touch();
    setHistory({ id: q.id, edits: [...edits, next] });
  };
  const undo = () => {
    if (!live) return;
    touch();
    setHistory({ id: q.id, edits: edits.slice(0, -1) });
  };
  const choose = (value: string) => {
    if (!live) return;
    // Each repair is a single substitution relative to Koda's original.
    const parts = repairing ? [...q.initial] : [...work.parts];
    if (work.selected !== null) parts[work.selected] = value;
    else if (repairing && parts.length === q.target.length) {
      early.touch();
      speak(say.replace);
      return;
    } else if (parts.length >= q.target.length) {
      early.touch();
      speak(say.replace);
      return;
    } else parts.push(value);
    save({ parts, selected: null });
  };
  const ready = live && work.selected === null && work.parts.length === q.target.length && !same(work.parts, q.initial);
  const check = () => {
    if (!ready) return;
    early.touch();
    const given = work.parts.join(reading ? ' ' : '');
    if (same(work.parts, q.target)) {
      const praise = q.fix ? say.fixed : round.attempt > 1 ? say.keep : q.praise;
      setSuccess(q);
      setMessage({ id: q.id, text: praise });
      early.right(given, praise);
    } else {
      tip.current = { id: q.id, text: hint(q, work.parts) };
      early.wrong('check', given);
    }
  };
  useEffect(() => {
    if (!live) return;
    const key = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
      if (event.target instanceof HTMLElement && event.target.closest('input,textarea,[contenteditable=true]')) return;
      const letter = event.key.toLowerCase();
      if (letter === 'backspace') {
        event.preventDefault();
        undo();
      } else if (letter === 'enter' && !(event.target instanceof HTMLButtonElement)) {
        event.preventDefault();
        check();
      } else if (!reading && q.bank.includes(letter)) {
        event.preventDefault();
        choose(letter);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  const pos = repairing ? wrongAt(q) : q.target.length - 1;
  const prompt = q.prompt;
  return (
    <EarlyRoundView
      early={{ ...early, showHand: early.demo === 'move' }}
      koda={koda}
      lesson={lesson}
      fallbackTitle="English Builders"
      totalQuestions={total}
      compactPrompt
      prompt={prompt}
      watching={prompt}
      spoken={early.demo || reading ? prompt : `${q.expected}.`}
      move={{ from: 'key-' + q.target[pos], to: 'slot-' + pos }}
    >
      <div className="ge-board">
        <div className="ge-scene">
          {reading ? (
            <div className="ge-story">
              {q.passage?.map((line) => <p key={line}>{line}</p>)}
            </div>
          ) : (
            <div className="ge-row ge-word">
              {q.fix && !solved && <Picture name="fox" className="ge-fox" />}
              {q.from && (
                <>
                  <Picture name={q.from.picture} className="ge-picture ge-from" />
                  <ArrowRight aria-hidden />
                </>
              )}
              <Picture name={q.picture!} className="ge-picture" />
            </div>
          )}
          <div className="ge-row" aria-label="Your answer">
            {q.target.map((_, i) => {
              const part = work.parts[i];
              return (
                <button
                  key={i}
                  type="button"
                  className="ge-slot"
                  data-early={'slot-' + i}
                  data-filled={!!part}
                  aria-label={(reading ? 'Picture ' : 'Letter ') + (i + 1) + (part ? ', ' + part : ', empty')}
                  aria-pressed={work.selected === i}
                  disabled={!live || !part}
                  onClick={() => save({ ...work, selected: work.selected === i ? null : i })}
                >
                  {part && <Tile q={q} value={part} size={46} />}
                </button>
              );
            })}
          </div>
        </div>
        <div className="ge-note" role="status">
          {solved ? note || q.praise : note || (repairing && q.initial.length === q.target.length ? say.replace : '')}
        </div>
        <div className="ge-row ge-bank" data-letters={!reading} data-count={q.bank.length}>
          {q.bank.map((part) => (
            <button
              key={part}
              type="button"
              className="ge-key"
              disabled={!live}
              data-early={'key-' + part}
              aria-label={part}
              onClick={() => choose(part)}
            >
              <Tile q={q} value={part} size={42} />
            </button>
          ))}
        </div>
        <div className="ge-row ge-actions">
          <button type="button" aria-label={ui.undo} disabled={!live || !edits.length} onClick={undo}>
            <Undo2 />
          </button>
          {!practice && (
            <button
              type="button"
              disabled={!live}
              onClick={() => {
                early.touch();
                if (note === q.how && early.replayDemo) {
                  early.replayDemo();
                  return;
                }
                round.useSupport('hint', 1);
                speak(q.how);
              }}
            >
              {note === q.how && early.replayDemo ? (
                <>
                  <RotateCcw size={18} />
                  {ui.replay}
                </>
              ) : (
                <>
                  <LifeBuoy size={18} />
                  {ui.help}
                </>
              )}
            </button>
          )}
          <button type="button" className="ge-check" data-missed={!!early.shaking} disabled={!ready} onClick={check}>
            <Check size={20} />
            {ui.check}
          </button>
        </div>
      </div>
    </EarlyRoundView>
  );
}

export const worksheet: WorksheetSource<Params> = {
  build(params, index, _seen, memory) {
    if (index === 0) return demo(params.question?.mode ?? params.mode ?? 'build');
    memory.current ??= deck(params);
    return memory.current(index);
  },
  prompt: (q: Question) => q.prompt,
  printed: (q: Question) => ({
    text: q.mode === 'read'
      ? `${q.passage!.join(' ')} ${q.fix ? 'One picture is wrong. Cross it out and draw the right one.' : 'Number the pictures in the order you read them. Two are not in the story.'}`
      : q.fix ? 'Koda made a mistake. Write the word the right way.'
      : q.from ? `Change one letter in “${q.from.word}” to make the new word. Write it.`
      : 'Say the word for the picture. Write it.',
    answer: q.target.join(q.mode === 'read' ? ', ' : ''),
  }),
  method: (q: Question) => q.mode === 'read' ? ['Read one word at a time.', 'Find its picture.'] : ['Say the word slowly.', 'Write the sounds in order. Read your word back.'],
  figure: (q: Question) => (
    <div className="ge-board ge-paper">
      {q.mode === 'read' ? (
        <div className="ge-row">
          {(q.fix ? q.initial : q.bank).map((tile) => <span key={tile} className="ge-card"><Tile q={q} value={tile} size={42} /></span>)}
        </div>
      ) : (
        <div className="ge-row">
          <Picture name={q.picture!} className="ge-picture" />
          {q.initial.length > 0 && <LetterWord text={q.initial.join('')} height={42} />}
          {[...q.expected].map((_, i) => <span key={i} className="ge-line" />)}
        </div>
      )}
    </div>
  ),
};
