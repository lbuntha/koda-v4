import { useEffect, useState } from 'react';
import { ArrowRight, Check, Hand, Plus, RotateCcw, Volume2 } from 'lucide-react';
import type { ActivityProps, WorksheetSource } from '../types';
import { DragPiece, EarlyRoundView, useEarlyRound, type EarlyRound } from '../kit/early';
import type { HandMove } from '../kit/early';
import { LetterWord } from '../kit/early/Picture';
import { Card, Pic, Room, Written } from './Art';
import { deck, hands, label, onScreen, praise, quiet, sound, spoken, type Params, type Question } from './questions';
import words from './locales/en.json';
import './english.css';

/** How far the child is with one question. */
interface Work {
  id: string;
  /** build: which tile lies in which gap. */
  placed: Record<number, number>;
  /** count: taps so far. */
  count: number;
  /** blend: the letters are together. */
  pushed: boolean;
  /** A tile picked up by a tap, waiting for a place. */
  picked: string;
  done: boolean;
}
const fresh = (id: string): Work => ({ id, placed: {}, count: 0, pushed: false, picked: '', done: false });

interface BoardProps {
  q: Question;
  early: EarlyRound<Question>;
  work: Work;
  /** Show it finished: after a right answer, or when Koda has shown the move. */
  done: boolean;
  live: boolean;
  speech: boolean;
  drag: boolean;
  set(change: Partial<Work>): void;
}
const isWord = (tile: string, q: Question) => q.mode === 'order' || q.mode === 'marks' || q.mode === 'finish' || q.mode === 'finishsight' || /^[A-Z]/.test(tile);
const isPicture = (q: Question) => q.mode === 'compound' || q.mode === 'next';
const Tile = ({ tile, q }: { tile: string; q: Question }) =>
  isPicture(q) ? <Card value={tile} /> : isWord(tile, q) ? <Written text={tile} height={38} /> : <LetterWord text={tile} height={56} />;
/** The gaps in the row, left to right. */
const gapsOf = (q: Question) => q.cells!.flatMap((cell, i) => (cell === null ? [i] : []));

/** The next right move, for Koda's hand. */
function moveFor(q: Question, work: Work): HandMove {
  if (q.kind === 'count') return { from: work.count >= q.count! ? 'done' : 'beat' };
  if (q.kind === 'place') {
    const [thing, spot] = q.answer.split(',');
    return { from: 't' + q.choices.indexOf(thing), to: spot, carry: <span className="ke-carry"><Pic word={thing} /></span> };
  }
  if (q.kind === 'build') {
    const next = Math.max(0, gapsOf(q).findIndex((_, k) => work.placed[k] === undefined));
    const tile = q.choices.findIndex((t, i) => t === q.fill![next] && !Object.values(work.placed).includes(i));
    return { from: 't' + tile, to: 'gap' + next, carry: <span className="ke-tile ke-carried"><Tile tile={q.fill![next]} q={q} /></span> };
  }
  const to = String(q.choices.indexOf(q.answer));
  if (q.mode === 'blend' && !work.pushed) return { from: 'push' };
  return hands.includes(q.mode) ? { from: 'sample', to, carry: <span className="ke-carry"><Card value={q.subject!} /></span> } : { from: to };
}

function finish({ early, q, set }: BoardProps) {
  set({ done: true });
  early.right(q.expected, praise(q));
}

function TapBoard(props: BoardProps) {
  const { q, early, work, done, live, speech, drag, set } = props;
  const blend = q.mode === 'blend';
  const ready = live && (!blend || work.pushed);
  const choose = (i: number) => {
    if (!ready || !q.choices[i]) return;
    early.touch();
    if (q.choices[i] === q.answer) finish(props);
    else early.wrong(String(i), label(q.choices[i]));
  };
  const letters = blend ? [...q.subject!.slice(3)] : [];
  const wide = q.mode === 'capital';
  const layout = q.mode === 'insentence' ? 'sentence' : q.mode === 'cover' ? 'book' : wide ? 'stack' : q.choices.length === 4 ? 'four' : undefined;
  return (
    <>
      {q.subject && !blend && (
        <div className="ke-scene" data-text={q.subject.startsWith('@s:') || undefined}>
          {drag && !done ? (
            <DragPiece name="sample" flight={q.id} label={label(q.subject)} disabled={!live} picked={work.picked === 'sample'} carried={early.demo === 'move'}
              onTouch={early.touch} onPick={() => set({ picked: 'sample' })} onDrop={(name) => choose(Number(name))}>
              <Card value={q.subject} />
            </DragPiece>
          ) : (
            <Card value={q.subject} />
          )}
        </div>
      )}
      {blend && (
        <div className="ke-scene ke-push" data-together={work.pushed || done || undefined}>
          {letters.map((c, i) => (
            <button key={i} type="button" className="ke-tile" disabled={!live} aria-label={sound(c)} onClick={() => { early.touch(); void early.say(sound(c)); }}>
              <LetterWord text={c} height={62} />
            </button>
          ))}
          {!work.pushed && !done && (
            <button type="button" className="ke-action" data-early="push" disabled={!live}
              onClick={() => { early.touch(); early.step(); set({ pushed: true }); }}>
              {words.push}
              <ArrowRight />
            </button>
          )}
        </div>
      )}
      <div className="ke-choices" data-layout={layout} data-wait={(blend && !work.pushed && !done) || undefined}
        style={layout ? undefined : { gridTemplateColumns: `repeat(${q.choices.length}, minmax(0, 1fr))` }}>
        {q.choices.map((card, i) => {
          const right = done && card === q.answer;
          const state = right ? 'hit' : early.helping && card === q.answer ? 'help' : early.shaking === String(i) ? 'miss' : undefined;
          return (
            <div key={card} className="ke-option" data-state={state} data-part={card.match(/^@b:(\w+)/)?.[1]}>
              <button type="button" className="ke-choice" data-early={i} data-drop={drag ? i : undefined} disabled={!ready} aria-label={label(card)} onClick={() => choose(i)}>
                <Card value={card} />
                {right && <Check className="ke-tick" />}
              </button>
              {speech && !quiet.includes(q.mode) && !card.startsWith('@g') && (
                <button type="button" className="ke-hear" disabled={!live} aria-label={`${words.listen} ${label(card)}`}
                  onClick={() => { early.touch(); void early.say(label(card)); }}>
                  <Volume2 size={20} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

function BuildBoard(props: BoardProps) {
  const { q, early, work, done, live, set } = props;
  const gaps = gapsOf(q);
  const put = (tile: number, gap: number) => {
    if (!live || gap < 0 || work.placed[gap] !== undefined) return;
    early.touch();
    if (q.choices[tile] !== q.fill![gap]) {
      early.wrong('t' + tile, q.choices[tile]);
      return;
    }
    const placed = { ...work.placed, [gap]: tile };
    set({ placed });
    if (Object.keys(placed).length === gaps.length) {
      finish({ ...props, set: (change) => set({ placed, ...change }) });
      return;
    }
    early.step();
    if (q.choices[tile].length === 1) void early.say(sound(q.choices[tile]));
  };
  const open = gaps.findIndex((_, k) => work.placed[k] === undefined);
  const used = Object.values(work.placed);
  const text = !isPicture(q) && q.cells!.some((c) => c && c.length > 1);
  const spelling = !isPicture(q) && !isWord(q.fill![0], q);
  return (
    <>
      {q.subject && (
        <div className="ke-scene">
          {q.becomes ? (
            <span className="ke-change">
              <span data-old={done || undefined}><Card value={q.subject} /></span>
              <ArrowRight />
              <span><Card value={q.becomes} /></span>
            </span>
          ) : (
            <Card value={q.subject} />
          )}
        </div>
      )}
      <div className="ke-row" data-text={text || undefined} data-joined={(done && spelling) || undefined}>
        {q.cells!.map((cell, i) => {
          if (cell !== null)
            return (
              <span key={i} className="ke-cell">
                <Tile tile={cell} q={q} />
              </span>
            );
          const k = gaps.indexOf(i);
          const has = done || work.placed[k] !== undefined;
          return (
            <span key={i} className="ke-gap" data-early={'gap' + k} data-drop={has ? undefined : 'gap' + k} data-full={has || undefined} data-size={isPicture(q) ? 'picture' : q.mode === 'marks' ? 'mark' : isWord(q.fill![k], q) ? 'word' : 'letter'}>
              {has && <Tile tile={q.fill![k]} q={q} />}
            </span>
          );
        })}
      </div>
      <div className="ke-tiles">
        {q.choices.map((tile, i) =>
          used.includes(i) || (done && q.fill!.includes(tile)) ? (
            <span key={i} className="ke-tile ke-used">
              <Tile tile={tile} q={q} />
            </span>
          ) : (
            <DragPiece key={i} name={'t' + i} flight={`${q.id}-${i}`} label={label(tile)} disabled={!live} wiggling={early.shaking === 't' + i}
              glowing={early.helping && tile === q.fill![open]} carried={early.demo === 'move' && tile === q.fill![0]} className="ke-tile"
              onTouch={early.touch} onPick={() => put(i, open)} onDrop={(name) => put(i, Number(name.slice(3)))}>
              <Tile tile={tile} q={q} />
            </DragPiece>
          ),
        )}
      </div>
    </>
  );
}

const MOST = 6;
function CountBoard(props: BoardProps) {
  const { q, early, work, done, live, set } = props;
  const n = done ? q.count! : work.count;
  const clap = q.mode === 'syllables';
  const beat = () => {
    if (!live || work.count >= MOST) return;
    early.touch();
    set({ count: work.count + 1 });
  };
  return (
    <>
      <div className="ke-scene">
        <Card value={q.subject!} />
      </div>
      <div className="ke-beats" role="status" aria-label={String(n)}>
        {Array.from({ length: Math.max(4, n) }, (_, i) => (
          <span key={i} data-full={i < n || undefined}>{i < n && i + 1}</span>
        ))}
      </div>
      <div className="ke-actions">
        <button type="button" className="ke-beat" data-early="beat" disabled={!live} aria-label={clap ? words.clap : words.tapSound} onClick={beat}>
          {clap ? <Pic word="clap" /> : <Plus strokeWidth={3} />}
          <span>{clap ? words.clap : words.tapSound}</span>
        </button>
        <span className="ke-side">
          <button type="button" className="ke-action" data-early="done" disabled={!live || !work.count}
            onClick={() => {
              if (work.count === q.count) finish(props);
              else {
                early.wrong('done', String(work.count));
                set({ count: 0 });
              }
            }}>
            <Check />
            {words.done}
          </button>
          <button type="button" className="ke-replay" disabled={!live || !work.count} onClick={() => { early.touch(); set({ count: 0 }); }}>
            <RotateCcw size={18} />
            {words.clear}
          </button>
        </span>
      </div>
    </>
  );
}

function PlaceBoard(props: BoardProps) {
  const { q, early, work, done, live, set } = props;
  const [thing, spot, base] = q.answer.split(',');
  const put = (tile: string, where: string) => {
    if (!live || !tile) return;
    early.touch();
    const item = q.choices[Number(tile.slice(1))];
    if (item === thing && where === spot) finish(props);
    else {
      early.wrong(tile, `${item} ${where}`);
      set({ picked: '' });
    }
  };
  return (
    <>
      <div className="ke-scene" data-text>
        <Card value={q.subject!} />
      </div>
      <div className="ke-scene ke-big">
        <Room base={base} thing={done ? thing : undefined} spot={spot}
          places={done ? undefined : (name) => (
            <button type="button" className="ke-place" data-early={name} data-drop={name} disabled={!live} aria-label={`${name} the ${base}`}
              data-waiting={work.picked || undefined} onClick={() => put(work.picked, name)} />
          )} />
      </div>
      <div className="ke-tiles">
        {q.choices.map((item, i) =>
          done && item === thing ? (
            <span key={item} className="ke-tile ke-used" />
          ) : (
            <DragPiece key={item} name={'t' + i} flight={`${q.id}-${item}`} label={label(item)} disabled={!live} picked={work.picked === 't' + i} wiggling={early.shaking === 't' + i}
              carried={early.demo === 'move' && item === thing} className="ke-tile ke-thing" onTouch={early.touch} onPick={() => set({ picked: 't' + i })} onDrop={(name) => put('t' + i, name)}>
              <Pic word={item} />
            </DragPiece>
          ),
        )}
        {!done && work.picked && <Hand className="ke-hold" aria-hidden />}
      </div>
    </>
  );
}
const BOARDS = { tap: TapBoard, build: BuildBoard, count: CountBoard, place: PlaceBoard };

export function English({ koda, params, level, lesson, onComplete }: ActivityProps<Params>) {
  const [round] = useState(() => deck(params));
  const early = useEarlyRound<Question>({
    koda,
    level,
    totalQuestions: round.total,
    practising: round.practice,
    resumable: round.practice,
    words,
    onComplete,
    demonstration: round.demonstration,
    build: round.build,
    sentence: spoken,
    landingMs: 1300,
  });
  const q = early.question;
  const [saved, setWork] = useState<Work>(() => fresh(q.id));
  const work = saved.id === q.id ? saved : fresh(q.id);
  const set = (change: Partial<Work>) => setWork((old) => ({ ...(old.id === q.id ? old : fresh(q.id)), ...change }));
  // Koda's own turn leaves nothing behind on the board.
  useEffect(() => {
    if (early.demo === 'look') setWork(fresh(q.id));
  }, [early.demo, q.id]);
  const [compact, setCompact] = useState(() => window.matchMedia?.('(max-height: 700px)')?.matches);
  useEffect(() => {
    const screen = window.matchMedia?.('(max-height: 700px)');
    const change = () => setCompact(screen.matches);
    screen?.addEventListener?.('change', change);
    return () => screen?.removeEventListener?.('change', change);
  }, []);
  const speech = koda.config.isEnabled('audio_speech', true);
  const text = onScreen(q, speech);
  const done = early.demo === 'done' || (!early.demo && work.done);
  const Board = BOARDS[q.kind];
  const live = early.live && !done;
  return (
    <EarlyRoundView
      early={early}
      koda={koda}
      lesson={lesson}
      totalQuestions={round.total}
      compactPrompt={compact}
      fallbackTitle="Kindergarten English"
      prompt={text}
      spoken={spoken(q)}
      watching={text}
      move={moveFor(q, work)}
    >
      <div className="ke-board" data-mode={q.mode}>
        {q.story && speech && q.mode !== 'marks' && <p className="ke-story">{q.story}</p>}
        <Board q={q} early={early} work={work} done={done} live={live} set={set}
          speech={speech} drag={hands.includes(q.mode) && !round.practice} />
        {early.replayDemo && (
          <button type="button" className="ke-replay" disabled={!live} onClick={early.replayDemo}>
            <RotateCcw size={18} />
            {words.replay}
          </button>
        )}
      </div>
    </EarlyRoundView>
  );
}

export const worksheet: WorksheetSource<Params> = {
  build: (params, index) => deck(params).build(index),
  prompt: spoken,
  printed: (q: Question) => ({
    text: `${spoken(q)} ${{ tap: words.paper, build: words.build, count: words.count, place: words.draw }[q.kind]}`,
    answer: q.kind === 'place' ? praise(q) : q.expected,
  }),
  figure: (q: Question) => (
    <div className="ke-board ke-paper">
      {q.subject && <Card value={q.subject} />}
      {q.kind === 'place' && <Room base={q.answer.split(',')[2]} />}
      {q.cells && (
        <div className="ke-row">
          {q.cells.map((cell, i) => (
            <span key={i} className={cell === null ? 'ke-gap' : 'ke-cell'} data-size={isPicture(q) ? 'picture' : 'word'}>
              {cell !== null && <Tile tile={cell} q={q} />}
            </span>
          ))}
        </div>
      )}
      {q.kind !== 'count' && q.kind !== 'place' && (
        <div className="ke-tiles">
          {q.choices.map((card, i) => (
            <span key={i} className="ke-tile">
              {q.kind === 'build' ? <Tile tile={card} q={q} /> : <Card value={card} />}
            </span>
          ))}
        </div>
      )}
    </div>
  ),
};
