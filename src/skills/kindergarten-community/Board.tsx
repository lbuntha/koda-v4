import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, RotateCcw, Volume2 } from 'lucide-react';
import { SvgAsset } from '../../assets/svg';
import { Picture } from '../kit/early/Picture';
import { DragPiece, EarlyRoundView, Landed, useEarlyRound, type EarlyRound } from '../kit/early';
import type { ActivityProps, WorksheetSource } from '../types';
import { matching, questions, routes, sequences, type Params, type Question } from './questions';
import { type Card } from './scenarios';
import english from './locales/en.json';
import { liveWords, skillLines } from '../kit/i18n';
import './board.css';

const words = liveWords('kindergarten-community', english);
/** An English line from the scenarios, in the language on screen. */
const written = skillLines('kindergarten-community');
const line = (text: string) => {
  const road = /^Road (\d+)$/.exec(text);
  return road ? words.road.replace('{n}', road[1]) : written(text);
};

function ImageTile({ name }: { name: string }) {
  return name === 'kit-calendar' || name === 'kit-camera' || name === 'kit-globe' ? (
    <span className="cc-art">
      <SvgAsset id={name} untitled size="100%" />
    </span>
  ) : (
    <Picture name={name} className="cc-art" />
  );
}

function Tile({ item, caption = true }: { item: Card; caption?: boolean }) {
  return (
    <span className="cc-tile">
      <span className="cc-images">
        {item.pictures.map((name, i) => (
          <ImageTile key={i} name={name} />
        ))}
      </span>
      {caption && <span>{line(item.label)}</span>}
    </span>
  );
}

function Evidence({ q, done }: { q: Question; done: boolean }) {
  const pics = q.model.pictures;
  if (q.taskKind === 'check')
    return (
      <div className="cc-pair">
        {[0, 2].map((i) => (
          <span key={i} className="cc-print">
            {pics.slice(i, i + 2).map((p) => (
              <span key={p} className={done && pics.filter((x) => x === p).length === 2 ? 'cc-focus' : ''}>
                <ImageTile name={p} />
              </span>
            ))}
          </span>
        ))}
      </div>
    );
  if (q.taskKind === 'enough') {
    const count = pics.filter((p) => p === pics[0]).length;
    return (
      <div className="cc-pair">
        {pics.slice(0, count).map((p, i) => (
          <span key={i} className="cc-column">
            <ImageTile name={p} />
            {pics[count + i] ? <ImageTile name={pics[count + i]} /> : <span className="cc-hole">{done ? '1' : '?'}</span>}
          </span>
        ))}
      </div>
    );
  }
  if (q.taskKind === 'turns')
    return (
      <div className="cc-pair">
        {pics.map((p) => (
          <span key={p} className="cc-ballot cc-had">
            <ImageTile name={p} />
            <span className="cc-badge">
              <Check size={20} />
            </span>
          </span>
        ))}
        <span className="cc-hole">{done ? <ImageTile name={q.choices[q.path[0]].pictures[0]} /> : '?'}</span>
      </div>
    );
  if (q.taskKind === 'vote')
    return (
      <div className="cc-pair">
        {pics.map((p, i) => (
          <span key={i} className={done && p === q.choices[q.path[0]].pictures[0] ? 'cc-focus' : 'cc-ballot'}>
            <ImageTile name={p} />
          </span>
        ))}
      </div>
    );
  if (q.taskKind === 'photo')
    return (
      <span className="cc-print">
        {pics.map((p, i) => (
          <span key={i} className={done && (q.choices[q.path[0]].pictures[0] === p || p === 'bird') ? 'cc-focus' : ''}>
            <ImageTile name={p} />
          </span>
        ))}
      </span>
    );
  const overhead = ['above', 'terrain'].includes(q.taskKind);
  return (
    <span className="cc-evidence">
      <Tile item={q.model} caption={['trade', 'months', 'days', 'needs'].includes(q.taskKind)} />
      {overhead && (
        <span className="cc-aerial">
          <ImageTile name={pics[0] + '-above'} />
        </span>
      )}
    </span>
  );
}

function Trail({ q, steps }: { q: Question; steps: number }) {
  const points = q.path
    .slice(0, steps)
    .map((i) => [i % 2 ? 75 : 25, i < 2 ? 25 : 75].join(','))
    .join(' ');
  return (
    <svg className="cc-trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 50H100 M50 0V100" stroke="#f4efe8" strokeWidth="8" />
      <path d="M0 50H100 M50 0V100" stroke="#d4aa6c" strokeDasharray="3 3" strokeWidth="1" />
      <polyline points={points} stroke="#7144ce" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function Board({
  q,
  early,
  steps = 0,
  choose,
  speech,
}: {
  q: Question;
  early?: EarlyRound<Question>;
  steps?: number;
  choose?: (i: number) => void;
  speech?: boolean;
}) {
  const [picked, setPicked] = useState(false);
  const topic = q.taskKind;
  const order = sequences.includes(topic) && !q.practice;
  const walk = topic === 'route' && !q.practice;
  const route = routes.includes(topic);
  const map = topic === 'draw';
  const compass = topic === 'compass';
  const drag = matching.includes(topic) && !q.practice;
  const done = steps === q.path.length;
  // On a slow first load the child must see every option before a tap can count.
  const root = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useLayoutEffect(() => {
    if (!early) return;
    let here = true;
    const images = Array.from(root.current?.querySelectorAll('img') ?? []);
    const pending = images.filter((image) => typeof image.decode === 'function' && (!image.complete || !image.naturalWidth));
    if (!pending.length) {
      setReady(true);
      return;
    }
    void Promise.all(pending.map((image) => image.decode()))
      .then(() => {
        if (here) setReady(true);
      })
      .catch(() => {
        if (here) setFailed(true);
      });
    return () => {
      here = false;
    };
  }, [q.id]);
  const live = Boolean(early?.live && ready);
  const next = q.path[steps];
  const flight = q.id + '-piece';
  const read = (label: string) => {
    early?.touch();
    void early?.say(line(label));
  };
  const piece = <Evidence q={q} done={done} />;
  const saving = topic === 'save' && q.choices[q.path[0]].pictures[0] === 'jar';
  const showModel = q.model.pictures.length > 0;
  return (
    <div ref={root} className="cc-board" data-topic={topic} data-result={done ? 'done' : (early?.demo ?? 'play')}>
      {failed && (
        <button type="button" className="cc-replay" onClick={() => window.location.reload()}>
          {words.retry}
        </button>
      )}
      {q.legend && (
        <div className="cc-key">
          <strong>{words.key}</strong>
          {q.legend.map(({ place, symbol }) => (
            <span key={symbol.label} className="cc-entry">
              <Tile item={place} caption={false} />
              <span>=</span>
              <Tile item={symbol} caption={false} />
            </span>
          ))}
        </div>
      )}
      {q.strip && (
        <div className="cc-strip" aria-hidden="true" style={{ '--n': q.strip.length > 7 ? 6 : 7 } as React.CSSProperties}>
          {q.strip.map((c) => (
            <span key={c.label} data-on={c === (q.model.label ? q.model : q.choices[q.path[0]]) || undefined}>
              <ImageTile name={c.pictures[0]} />
            </span>
          ))}
        </div>
      )}
      {q.line && (
        <div className="cc-line">
          {q.line.map((c, i) => (
            <React.Fragment key={c.label}>
              {route && i > 0 && <span>→</span>}
              <Tile item={c} caption={false} />
            </React.Fragment>
          ))}
        </div>
      )}
      {order && (
        <div className="cc-line cc-order">
          {q.path.map((i, j) => (
            <span key={j} className="cc-slot">
              {j < steps ? (
                <span className="cc-pop">
                  <Tile item={q.choices[i]} caption={topic === 'days'} />
                </span>
              ) : (
                j + 1
              )}
            </span>
          ))}
        </div>
      )}
      {showModel && (
        <div className="cc-scene">
          {drag && early
            ? !done && (
                <DragPiece
                  name="piece"
                  label={line(q.model.label)}
                  flight={flight}
                  onDrop={(s) => choose?.(Number(s))}
                  onPick={() => {
                    setPicked(true);
                    read(q.model.label);
                  }}
                  picked={picked}
                  onTouch={early.touch}
                  disabled={!live}
                  carried={early.demo === 'move'}
                >
                  {piece}
                </DragPiece>
              )
            : piece}
          {drag && done && (
            <span className="cc-pop cc-outcome">
              {saving ? (
                <>
                  <ImageTile name="jar" />
                  <span className="cc-coins">
                    {q.model.pictures
                      .filter((p) => p === 'counter')
                      .map((p, i) => (
                        <ImageTile key={i} name={p} />
                      ))}
                  </span>
                </>
              ) : (
                <Tile item={q.model} caption={false} />
              )}
              <span>→</span>
              <Tile
                item={
                  saving ? { pictures: q.model.pictures.slice(-1), label: q.choices[q.path[0]].label } : q.choices[q.path[0]]
                }
              />
            </span>
          )}
        </div>
      )}
      <div
        className={walk ? 'cc-walk' : map ? 'cc-route' : compass ? 'cc-compass' : q.legend ? 'cc-map' : 'cc-choices'}
        style={{ '--n': q.choices.length } as React.CSSProperties}
      >
        {map && <Trail q={q} steps={steps} />}
        {compass && (
          <div className="cc-center">
            <ImageTile name="mango" />
          </div>
        )}
        {q.choices.map((c, i) => {
          const position = q.path.slice(0, steps).indexOf(i);
          const selected = position >= 0;
          const active = early?.helping && i === next;
          const label = q.legend?.find((pair) => pair.symbol === c)?.place;
          const reveal = selected && label ? label : c;
          // Never print answers on an identification task or name a map destination before the move.
          const captions = ![
            'above',
            'terrain',
            'land',
            'water',
            'flags',
            'famous',
            'position',
            'key',
            'compass',
            'turns',
            'before',
            'route',
            'photo',
            'check',
            'vote',
            'enough',
          ].includes(topic);
          const art = (
            <>
              {compass && <strong>{words.compass[(['N', 'W', 'E', 'S'] as const)[i]]}</strong>}
              {!c.road && <Tile item={reveal} caption={captions || !!(selected && label)} />}
              {selected && <span className="cc-badge">{q.path.length > 1 ? position + 1 : <Check size={20} />}</span>}
              {selected && drag && (
                <span className="cc-placed">
                  <Landed name={flight}>
                    <Tile item={q.model} caption={false} />
                  </Landed>
                </span>
              )}
            </>
          );
          const state = selected ? 'hit' : active ? 'hint' : early?.shaking === String(i) ? 'miss' : '';
          return (
            <div key={i} className="cc-place" data-state={state} data-road={c.road}>
              {early ? (
                <button
                  type="button"
                  className="cc-choice"
                  data-early={i}
                  data-drop={drag ? i : undefined}
                  disabled={!live || selected}
                  aria-label={line(c.label)}
                  onClick={() => choose?.(i)}
                >
                  {art}
                </button>
              ) : (
                <span className="cc-choice">{art}</span>
              )}
              {speech && captions && !route && (
                <button
                  type="button"
                  className="cc-speak"
                  disabled={!live}
                  aria-label={words.listen + ' — ' + line(c.label)}
                  onClick={() => read(c.label)}
                >
                  <Volume2 size={20} />
                </button>
              )}
            </div>
          );
        })}
      </div>
      {early?.replayDemo && !q.practice && (
        <button type="button" className="cc-replay" disabled={!live} onClick={early.replayDemo}>
          <RotateCcw size={18} />
          {words.replay}
        </button>
      )}
    </div>
  );
}

export const Community: React.FC<ActivityProps<Params>> = ({ params, koda, level, lesson, onComplete }) => {
  const [compact, setCompact] = useState(() => window.matchMedia?.('(max-height: 680px)')?.matches);
  useLayoutEffect(() => {
    const media = window.matchMedia?.('(max-height: 680px)');
    const change = () => setCompact(media.matches);
    media?.addEventListener?.('change', change);
    return () => media?.removeEventListener?.('change', change);
  }, []);
  const [deck] = useState(() => questions(params));
  const early = useEarlyRound<Question>({
    koda,
    level,
    totalQuestions: deck.total,
    practising: deck.practice,
    resumable: deck.practice,
    words,
    build: deck.build,
    demonstration: deck.demonstration,
    sentence: (q) => line(q.prompt),
    onComplete,
  });
  const q = early.question;
  const [progress, setProgress] = useState({ id: '', steps: 0 });
  // The hand models the first tap. The rest of a route or timeline unfolds in order.
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (early.demo !== 'move' || q.path.length < 2) {
      setShown(0);
      return;
    }
    const timers = q.path.map((_, i) => window.setTimeout(() => setShown(i + 1), 1100 + i * Math.min(430, 1500 / q.path.length)));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [early.demo, q]);
  const steps = early.demo ? (early.demo === 'done' ? q.path.length : shown) : progress.id === q.id ? progress.steps : 0;
  const next = q.path[steps];
  const choose = (i: number) => {
    if (!early.live || !q.choices[i] || next === undefined) return;
    early.touch();
    const label = q.choices[i].label;
    if (i !== next) return early.wrong(String(i), label);
    setProgress({ id: q.id, steps: steps + 1 });
    if (steps + 1 < q.path.length) {
      early.step();
      if (!q.choices[i].road) void early.say(line(label));
    } else early.right(q.expected, line(q.legend?.find((p) => p.symbol === q.choices[i])?.place.label ?? label));
  };
  const move =
    matching.includes(q.taskKind) && !q.practice
      ? {
          from: 'piece',
          to: String(next),
          flight: q.id + '-piece',
          carry: (
            <span className="cc-carry">
              <Tile item={q.model} caption={false} />
            </span>
          ),
        }
      : { from: String(early.demo ? q.path[0] : next) };
  return (
    <EarlyRoundView
      compactPrompt={compact}
      koda={koda}
      lesson={lesson}
      early={early}
      totalQuestions={deck.total}
      fallbackTitle="World Explorers"
      prompt={line(q.prompt)}
      watching={line(q.prompt)}
      move={move}
    >
      <Board q={q} early={early} steps={steps} choose={choose} speech={koda.config.isEnabled('audio_speech', true)} />
    </EarlyRoundView>
  );
};

export const worksheet: WorksheetSource<Params> = {
  build: (params, index) => questions(params).build(index),
  prompt: (q: Question) => line(q.prompt),
  printed: (q: Question) => ({ text: line(q.prompt) + ' ' + (q.path.length > 1 ? words.trace : words.print), answer: q.expected.split(' → ').map((label) => line(label)).join(' → ') }),
  figure: (q: Question) => <Board q={q} />,
};
