import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Undo2, RotateCcw, LifeBuoy, BookOpen, Volume2 } from 'lucide-react';
import type { ActivityProps, WorksheetSource } from '../types';
import { useEarlyRound, EarlyRoundView } from '../kit/early';
import { LetterWord, Picture } from '../kit/early/Picture';
import { deck, demo, hint, same, ui, type Params, type Question } from './questions';
import './english.css';

type Edit = { parts: string[]; selected: number | null };
function start(q: Question): Edit {
  return { parts: q.initial, selected: null };
}
function show(q: Question, done: boolean): Edit {
  if (done) return { parts: q.target, selected: null };
  if (q.initial.length) return { parts: q.initial, selected: q.initial.findIndex((x, i) => x !== q.target[i]) };
  return { parts: q.target.slice(0, -1), selected: null };
}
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
    words: { watch: ui.watch, yourTurn: ui.turn },
  });
  const { question: q, live, round } = early;
  const [history, setHistory] = useState<{ id: string; edits: Edit[] }>({ id: '', edits: [] });
  const edits = history.id === q.id ? history.edits : [];
  const work = early.demo ? show(q, early.demo === 'done') : (edits.at(-1) ?? start(q));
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
    else if (repairing) {
      early.touch();
      speak(ui.replace);
      return;
    } else if (parts.length >= q.target.length) {
      early.touch();
      speak(ui.replace);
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
      const praise = q.fix ? ui.fixed : round.attempt > 1 ? ui.keep : q.praise;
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
  const pos = q.initial.length ? q.initial.findIndex((x, i) => x !== q.target[i]) : q.target.length - 1;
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
      spoken={q.spoken}
      move={{ from: 'key-' + q.target[pos], to: 'slot-' + pos }}
    >
      <div className="ge-board">
        <div className="ge-scene">
          {reading ? (
            <div className="ge-story">
              <BookOpen aria-hidden />
              <div>
                {q.passage?.split('. ').map((line, i) => (
                  <div key={i}>
                    {line}
                    {i === 0 ? '.' : ''}
                  </div>
                ))}
              </div>
            </div>
          ) : solved || early.demo ? (
            <Picture name={q.expected} className="ge-picture" />
          ) : (
            <div className="ge-clue">
              <Picture name="fox" className="ge-fox" />
              <span>{q.clue}</span>
              {koda.speech.isEnabled() && koda.config.isEnabled('audio_speech', true) && (
                <button
                  type="button"
                  aria-label={ui.repeat}
                  disabled={!live}
                  onClick={() => {
                    early.touch();
                    round.useSupport('audio_replay');
                    void early.say(q.spoken);
                  }}
                >
                  <Volume2 />
                </button>
              )}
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
                  aria-label={(reading ? 'Word ' : 'Letter ') + (i + 1) + (part ? ', ' + part : ', empty')}
                  aria-pressed={work.selected === i}
                  disabled={!live || !part}
                  onClick={() => save({ ...work, selected: work.selected === i ? null : i })}
                >
                  {part && (reading ? part : <LetterWord text={part} height={46} />)}
                </button>
              );
            })}
          </div>
        </div>
        <div className="ge-note" role="status">
          {solved ? note || q.praise : note || (repairing ? ui.replace : reading ? 'Build a two-word answer.' : '')}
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
              {reading ? part : <LetterWord text={part} height={42} />}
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
    text: [
      q.passage,
      q.prompt,
      q.passage ? '' : q.clue,
      q.initial.length ? 'Change one part of “' + q.initial.join(q.passage ? ' ' : '') + '”.' : '',
    ]
      .filter(Boolean)
      .join(' '),
    answer: q.expected,
  }),
  method: (q: Question) =>
    q.passage
      ? ['Find the name in the question.', 'Read that line and write both words.']
      : ['Say the word for the clue.', 'Write the sounds in order. Read your word back.'],
};
