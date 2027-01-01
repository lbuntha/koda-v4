import { useEffect, useRef, useState, useCallback } from 'react';
import {
  ArrowUp,
  Check,
  Play,
  Undo2,
  RotateCcw,
  Footprints,
  Flower2,
  Leaf,
  House,
  PersonStanding,
  Waves,
  AlignJustify,
  Star,
} from 'lucide-react';
import type { ActivityProps } from '../../types';
import { SkillRound, useSkillRound, useMotionOK, useTogether, type RoundQuestion } from '../../kit';
import { World3D } from '../../kit/world3d';
import { skillLocales } from '../../kit/i18n';
import { useT } from '../../../lib/i18n';
import {
  pondOf,
  initial,
  run,
  dirs,
  stages,
  type Pond,
  type State,
  type Dir,
  type Reason,
} from '../internal/rules';
import { buildPond } from './pond';
import './trail.css';

const { t } = skillLocales('duck-trail');
type Setup = { stage?: number; seed?: string; practice?: boolean };
type Params = Setup & { question?: Setup };
type Question = RoundQuestion & { pond: Pond };
const rotation = { left: -90, right: 90, down: 180, up: 0 };
const pictures = { F: Flower2, L: Leaf, '*': Star, B: AlignJustify, H: House, '~': Waves };
const names: Record<string, string> = {
  F: 'flower',
  L: 'leaf',
  '*': 'pad',
  B: 'bridgeTile',
  H: 'dock',
  '~': 'waterTile',
  S: 'start',
  '.': 'grass',
};

type StageRef = { current: ReturnType<typeof buildPond> | null };
function PondView({
  pond: p,
  state,
  win,
  scene,
}: {
  pond: Pond;
  state: State;
  win: boolean;
  scene: StageRef;
}) {
  // The dynamic grid description belongs on the wrapper. Changing the canvas label rebuilds World3D.
  const frame = useRef({ state, win });
  frame.current = { state, win };
  const grid = p.rows
    .map((row, i) =>
      t('row', {
        n: i + 1,
        cells: [...row]
          .map((tile, j) => {
            const at = i * row.length + j;
            if (state.at === at) return t('player');
            if (state.joined.includes(p.ducks.indexOf(at)) || tile === 'S') return t('grass');
            return t(tile === 'B' && state.open ? 'opened' : names[tile]);
          })
          .join(', '),
      }),
    )
    .join('. ');
  const flat = (
    <div className="dt-flat" style={{ gridTemplateColumns: 'repeat(' + p.rows[0].length + ',1fr)' }}>
      {[...p.rows.join('')].map((tile, i) => {
        const active = state.at === i;
        const Icon = active
          ? PersonStanding
          : state.joined.includes(p.ducks.indexOf(i))
            ? null
            : pictures[tile as keyof typeof pictures];
        return (
          <div key={i} data-kind={tile === 'B' && state.open ? 'H' : tile}>
            {Icon && <Icon size={38} />}
          </div>
        );
      })}
    </div>
  );
  return (
    <div className="dt-scene" role="img" aria-label={grid}>
      <World3D<ReturnType<typeof buildPond>>
        onReady={(handle) => {
          scene.current = handle;
        }}
        onLost={() => {
          scene.current = null;
        }}
        build={(ctx) => buildPond(ctx, p, () => frame.current)}
        fallback={flat}
        label={t('title')}
        quiet={false}
      />
    </div>
  );
}
type GameProps = ActivityProps<Params>;
export function Trail({ params, koda, onComplete, lesson }: GameProps) {
  useT();
  const setup = { ...params, ...params.question };
  const stage = Math.max(0, Math.min(stages - 1, setup.stage ?? 0));
  const seed = useRef(setup.seed ?? String(Math.random()));
  const prompt = t('goal.' + stage);
  const nextQuestion = useCallback(
    (index: number): Question => {
      const pond = pondOf(stage, index, seed.current);
      return {
        pond,
        id: 'pond-' + stage + '-' + index + '-' + pond.rows.join('/'),
        taskKind: 'duck-trail',
        prompt,
        expected: 'home',
        itemCount: pond.ducks.length,
      };
    },
    [stage, prompt],
  );
  const speech = koda.config.isEnabled('audio_speech', true);
  const say = async (line: string) => {
    if (speech) await koda.speech.say(line, { rate: koda.config.get('speechRate', 1) });
  };
  const round = useSkillRound({
    koda,
    totalQuestions: 3,
    levelNumber: lesson?.levelNumber ?? 1,
    nextQuestion,
    onComplete,
    intro: speech ? prompt : undefined,
  });
  const q = round.question as Question;
  return <Puzzle key={q.id} {...{ round, koda, lesson, q, stage, say, speech }} />;
}

function Puzzle({
  round,
  koda,
  lesson,
  q,
  stage,
  say,
  speech,
}: {
  round: ReturnType<typeof useSkillRound>;
  koda: GameProps['koda'];
  lesson: GameProps['lesson'];
  q: Question;
  stage: number;
  say: (s: string) => Promise<void>;
  speech: boolean;
}) {
  const scene = useRef<ReturnType<typeof buildPond> | null>(null);
  const p = q.pond;
  const [cards, setCards] = useState<Dir[]>([]);
  const [history, setHistory] = useState<Dir[][]>([]);
  const [at, select] = useState(-1);
  const [state, show] = useState(() => initial(p));
  const [reason, tell] = useState<Reason | null>(null);
  const [playing, play] = useState(false);
  const [cursor, light] = useState(-1);
  const motion = useMotionOK();
  const trace = run(p, cards);
  const [walk, setWalk] = useState<number[]>([]);
  const together = useTogether({
    questionId: q.id,
    order: walk,
    useSupport: round.useSupport,
    sayStart: () => say(t('follow')),
    sayStep: (n) => say(t(cards[n - 1])),
    sayDone: () => say(t('edit')),
    onStep: (n) => {
      show(trace.states[Math.min(n, trace.states.length - 1)]);
      light(n - 1);
    },
  });
  const helping = together.active && !together.done;
  const locked = playing || !!round.feedback;
  const reset = () => {
    tell(null);
    select(-1);
    light(-1);
    show(initial(p));
  };
  function change(next: Dir[]) {
    if (locked || helping) return;
    setHistory((h) => [...h.slice(-24), cards]);
    setCards(next);
    reset();
  }
  function undo() {
    if (!history.length || locked || helping) return;
    setCards(history[history.length - 1]);
    setHistory(history.slice(0, -1));
    reset();
  }
  function add(d: Dir) {
    if (at >= 0) change(cards.map((v, i) => (i === at ? d : v)));
    else if (cards.length < p.limit) change([...cards, d]);
  }
  function start() {
    if (locked || helping || !cards.length) return;
    reset();
    play(true);
  }
  const finish = useRef(() => {});
  finish.current = () => {
    const { reason: r, states } = trace;
    const win = r === 'home';
    const message = r === 'short' && full ? 'revise' : r;
    play(false);
    if (!win) {
      const bad = Math.min(cards.length - 1, states.length - 1);
      light(-1);
      if (r !== 'short') select(bad);
    }
    if (!win && cards.length < p.limit) return;
    round.submit({
      correct: win,
      given: cards.join(','),
      expected: 'home',
      title: t(win ? 'success' : 'retry'),
      message: t(message),
    });
  };
  useEffect(() => {
    if (!playing) return;
    const { states, reason: r } = run(p, cards);
    let timer: number,
      idx = 0;
    const wait = (fn: () => void, delay: number) => {
      timer = window.setTimeout(() => (document.hidden ? wait(fn, 180) : fn()), delay);
    };
    function tick() {
      if (idx < states.length - 1) {
        light(idx);
        show(states[++idx]);
        // Keep the highlighted card in sync with the 3D landing. Flat boards just use the timer.
        const deadline = performance.now() + 2100;
        const landed = () => {
          if (scene.current && !scene.current.landed(states[idx]) && performance.now() < deadline)
            wait(landed, 60);
          else tick();
        };
        wait(landed, motion ? 525 : 185);
      } else {
        tell(r);
        if (r !== 'short' && r !== 'home') light(Math.min(cards.length - 1, idx));
        wait(() => finish.current(), motion ? (r === 'home' ? 1040 : 545) : 100);
      }
    }
    wait(tick, 150);
    return () => clearTimeout(timer);
  }, [cards, p, playing, motion]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.repeat ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        locked ||
        helping
      )
        return;
      const dir = dirs.find((d) => 'arrow' + d === e.key.toLowerCase());
      if (dir) add(dir);
      else if (e.key === 'Backspace') undo();
      else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) start();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  const win = reason === 'home';
  const full = cards.length === p.limit;
  const tip = helping
    ? 'follow'
    : reason === 'short' && full
      ? 'revise'
      : (reason ?? (playing ? 'watch' : at >= 0 ? 'edit' : full ? 'ready' : 'pick'));
  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={t('title')}
      round={round}
      totalQuestions={3}
      prompt={q.prompt ?? ''}
      onExit={() => koda.ui.exit()}
      hints={[t('hint.' + stage), t('watch')]}
      together={{
        start: () => {
          setWalk(
            cards
              .slice(
                0,
                trace.states.length - (trace.reason === 'short' || trace.reason === 'missing' ? 1 : 0),
              )
              .map((_, i) => i),
          );
          show(initial(p));
          light(-1);
          together.start();
        },
      }}
      onReadAloud={
        !speech
          ? undefined
          : () => {
              round.useSupport('audio_replay');
              void say(q.prompt ?? '');
            }
      }
      iconName="shapes"
      iconTone="purple"
    >
      <div className="dt-game">
        <PondView scene={scene} pond={p} state={state} win={win} />
        <section className="dt-controls">
          <div className="dt-goal">
            <strong>{t(p.match ? 'match' : 'ducks')}</strong>
            <div className="dt-badges">
              {p.ducks.map((_, id) => {
                const Badge = id === 0 ? Flower2 : Leaf;
                const joined = state.joined.includes(id);
                return (
                  <span
                    key={id}
                    className={joined ? 'joined' : ''}
                    aria-label={t(id ? 'leaf' : 'flower') + ' ' + (joined ? t('found') : '')}
                  >
                    {p.match ? (
                      <Badge size={26} color={id ? '#07865b' : '#e54e91'} />
                    ) : (
                      <img src="/skills/duck-trail/duck.svg" alt="" />
                    )}
                    {joined && <Check size={17} />}
                  </span>
                );
              })}
            </div>
          </div>
          <div className="dt-tray" data-size={p.limit} aria-label={t('tray')}>
            {Array.from({ length: p.limit }, (_, i) => {
              const card = cards[i];
              return (
                <button
                  type="button"
                  key={i}
                  aria-label={i + 1 + ' ' + t(card ?? 'empty')}
                  disabled={locked || !card || (helping && i !== together.glowing)}
                  data-state={
                    helping && i === together.glowing
                      ? 'active'
                      : cursor === i
                        ? 'active'
                        : at === i
                          ? 'edit'
                          : card
                            ? 'filled'
                            : 'empty'
                  }
                  onClick={() => {
                    if (helping) together.tap(i);
                    else {
                      select(at === i ? -1 : i);
                      light(-1);
                      tell(null);
                    }
                  }}
                >
                  {card ? (
                    <ArrowUp
                      size={32}
                      strokeWidth={3.4}
                      style={{ transform: 'rotate(' + rotation[card] + 'deg)' }}
                    />
                  ) : (
                    i + 1
                  )}
                </button>
              );
            })}
          </div>
          <p role="status" className="dt-tip">
            {t(tip)}
          </p>
          <div className="dt-arrows">
            {dirs.map((d) => (
              <button
                type="button"
                key={d}
                data-dir={d}
                aria-label={t(d)}
                disabled={locked || helping || (full && at < 0)}
                onClick={() => add(d)}
              >
                <ArrowUp strokeWidth={3.25} style={{ transform: 'rotate(' + rotation[d] + 'deg)' }} />
              </button>
            ))}
          </div>
          <div className="dt-actions">
            <button
              type="button"
              title={t('undo')}
              disabled={locked || helping || !history.length}
              onClick={undo}
            >
              <Undo2 />
            </button>
            <button
              type="button"
              title={t('reset')}
              disabled={locked || helping || !cards.length}
              onClick={() => change([])}
            >
              <RotateCcw />
            </button>
            <button type="button" data-play disabled={locked || helping || !cards.length} onClick={start}>
              {playing ? <Footprints /> : <Play fill="currentColor" size={21} />}
              {t(playing ? 'walking' : 'play')}
            </button>
          </div>
        </section>
      </div>
    </SkillRound>
  );
}
