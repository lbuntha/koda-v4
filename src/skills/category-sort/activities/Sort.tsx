import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import { Check, Hand, Layers, Lock, Undo2, Zap } from 'lucide-react';
import { useT } from '../../../lib/i18n';
import type { ActivityProps } from '../../types';
import {
  SkillRound,
  useSkillRound,
  useMotionOK,
  useTogether,
  type RoundQuestion,
  type Pace,
} from '../../kit';
import { playChrome } from '../../kit/round/answerSound';
import { skillLocales } from '../../kit/i18n';
import {
  canClear,
  deal,
  move,
  openFolders,
  slipsAllowed,
  tail,
  groups,
  levels,
  type Deal,
  type Group,
  type Card,
  type Destination,
} from '../internal/rules';
import { Art } from './Art';
import './sort.css';

const { t } = skillLocales('category-sort');
const hues: Record<Group, number> = {
  body: 332,
  music: 262,
  kitchen: 204,
  jobs: 18,
  plants: 146,
  weather: 205,
  toys: 338,
  insects: 25,
  animals: 260,
  fruit: 345,
  clothes: 210,
  vegetables: 145,
  sea: 202,
  furniture: 274,
  shapes: 16,
  travel: 170,
};
export type Params = {
  seed?: string;
  stage?: number;
  question?: { stage?: number; seed?: string };
};
type Props = ActivityProps<Params>;
type Question = RoundQuestion & { deal: Deal };
type Game = { board: Deal; streak: number };
type Drag = {
  x: number;
  y: number;
  id: string;
  pointer: number;
  active: boolean;
};
/** What the child is asked to do on this kind of board. */
const taskOf = ({
  linked,
  open,
  folders,
}: {
  linked: boolean;
  open: number;
  folders: number;
}) => (open < folders ? 'plan' : linked ? 'linked' : 'sort');
/** How long a word looks. Khmer marks sit on their letter, and its letters are a little wider. */
const letters = (word: string) =>
  word.replace(/[\p{M}\u200b]/gu, '').length +
  (/[\u1780-\u17ff]/.test(word) ? 2 : 0);
/** The longest word a card can show without breaking it. Longer ones come as pictures. */
const LONGEST: Record<number, number> = { 4: 9, 5: 8 };
const count = (board: Deal) => board.columns.flat().length;
export function Sort({ params, koda, lesson, onComplete }: Props) {
  useT();
  const setup = { ...params, ...params.question };
  const stage = setup.stage ?? 0;
  const seed = useRef(setup.seed ?? Math.random().toString(36));
  const nextQuestion = useCallback(
    (index: number, pace: Pace = 0): Question => {
      const board = deal(stage, index, seed.current, setup.seed ? 0 : pace);
      return {
        id: ['category', stage, seed.current, index].join('-'),
        taskKind: 'category-sort',
        deal: board,
        prompt: t(taskOf({ ...board, folders: board.folders.length })),
        itemCount: count(board),
        expected: 'sorted',
      };
    },
    [stage, setup.seed],
  );
  const speech = koda.config.isEnabled('audio_speech', true);
  const round = useSkillRound({
    koda,
    onComplete,
    totalQuestions: 3,
    nextQuestion,
    levelNumber: lesson?.levelNumber ?? 1,
    intro: speech ? t(taskOf(levels[stage] ?? levels[0])) : undefined,
  });
  const q = round.question as Question;
  return <Table key={q.id} {...{ q, round, koda, lesson, stage, speech }} />;
}
function Table({
  q,
  round,
  koda,
  lesson,
  stage,
  speech,
}: {
  q: Question;
  round: ReturnType<typeof useSkillRound>;
  koda: Props['koda'];
  lesson: Props['lesson'];
  stage: number;
  speech: boolean;
}) {
  const { language } = useT();
  const [game, setGame] = useState<Game>({ board: q.deal, streak: 0 });
  const { board, streak } = game;
  const [history, remember] = useState<Game[]>([]);
  const [picked, pick] = useState('');
  const [tip, notice] = useState('');
  const [celebrate, reward] = useState<Group | null>(null);
  const [wiggle, shake] = useState('');
  const [busy, lock] = useState(false);
  const [touched, touch] = useState(false);
  const [focus, setFocus] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const blockClick = useRef(false);
  const pending = useRef(0);
  const warning = useRef(0);
  const sparkle = useRef(0);
  const retry = useRef(false);
  const missed = useRef<string[]>([]);
  const lastVoice = useRef(0);
  const motion = useMotionOK();
  const total = count(q.deal);
  const remaining = count(board);
  const task = taskOf({ ...board, folders: board.folders.length });
  const open = openFolders(board);
  const stuck = useMemo(
    () => board.open < board.folders.length && !canClear(board),
    [board],
  );
  const disabled = busy || !!round.feedback;
  const say = async (key: string) => {
    if (speech)
      await koda.speech.say(t(key), {
        rate: koda.config.get('speechRate', 0.94),
      });
  };
  const guide = useTogether({
    questionId: q.id,
    order: [0],
    useSupport: round.useSupport,
    sayStart: () => say('follow'),
    sayStep: () => say(focus),
    sayDone: () => say('choose'),
  });
  const helping = guide.active && !guide.done;
  useEffect(
    () => () => {
      clearTimeout(pending.current);
      clearTimeout(warning.current);
      clearTimeout(sparkle.current);
    },
    [],
  );
  const items = tail(board, picked);
  const nodes = (id: string) =>
    tail(board, id).map((card) =>
      root.current!.querySelector<HTMLElement>(
        '[data-card="' + card.id + '"]',
      )!,
    );
  function clearDrag() {
    root.current?.querySelectorAll<HTMLElement>('.cs-lift').forEach((el) => {
      el.classList.remove('cs-lift');
      el.style.removeProperty('transform');
    });
    root.current?.querySelector('.cs-over')?.classList.remove('cs-over');
    drag.current = null;
  }
  function warn(id: string, key: string) {
    playChrome(koda, 'error');
    notice(key);
    shake(id);
    clearTimeout(warning.current);
    warning.current = window.setTimeout(() => shake(''), 480);
  }
  function place(id: string, target: Destination) {
    if (disabled || helping) return;
    const result = move(board, id, target);
    if (typeof result === 'string') {
      if (motion)
        for (const el of nodes(id)) {
          const transform = getComputedStyle(el).transform;
          if (transform !== 'none')
            el.animate?.([{ transform }, { transform: 'none' }], {
              duration: 235,
              easing: 'ease-out',
            });
        }
      clearDrag();
      if (result === 'cancel') return;
      pick(id);
      if (result === 'wrong' && 'folder' in target) {
        setGame({ ...game, streak: 0 });
        setFocus(id);
        retry.current = true;
        void say('wrong');
        // A slip or two on a big board is forgiven. The same card twice, or many slips, counts.
        const again = missed.current.includes(id);
        missed.current.push(id);
        if (again || missed.current.length > slipsAllowed(q.deal))
          round.submit({
            correct: false,
            title: t('wrong'),
            message: t('hint'),
            given: id + '-' + target.folder,
          });
      }
      if (result === 'mixed' || result === 'closed') void say(result);
      warn(id, result);
      return;
    }
    const folder = 'folder' in target;
    const flying = tail(board, id);
    const to = root.current!.querySelector<HTMLElement>(
      'folder' in target
        ? '[data-folder="' + target.folder + '"]'
        : '[data-col="' + target.column + '"]',
    )!;
    lock(true);
    if (folder && motion && typeof to.animate === 'function') {
      const end = to.getBoundingClientRect();
      nodes(id).forEach((node, i) => {
        const r = node.getBoundingClientRect();
        const from = getComputedStyle(node).transform;
        // The bounding box already includes the drag offset. Animate to the folder in the card's local coordinates.
        const offset =
          from === 'none' ? { e: 0, f: 0 } : new DOMMatrixReadOnly(from);
        const dx = end.left + end.width / 2 - r.left - r.width / 2 + offset.e,
          dy = end.top + end.height / 2 - r.top - r.height / 2 + offset.f;
        node.classList.add('cs-lift');
        node.animate(
          [
            { transform: from },
            {
              transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.28)',
              opacity: 0,
            },
          ],
          {
            duration: 270,
            delay: i * 38,
            easing: 'cubic-bezier(.24,.7,.4,1)',
            fill: 'forwards',
          },
        );
      });
    }
    const finish = () => {
      if ('folder' in target) {
        const full = !result.columns.some((col) =>
          col.some((c) => c.group === target.folder),
        );
        const opened = openFolders(result).some((g) => !open.includes(g));
        const phrase = opened
          ? 'opened'
          : retry.current
            ? 'again'
            : flying.length > 1
              ? 'stack'
              : full
                ? 'full'
                : 'nice';
        if (full || flying.length > 1) {
          reward(target.folder);
          clearTimeout(sparkle.current);
          sparkle.current = window.setTimeout(() => reward(null), 900);
        }
        if (
          count(result) === 0 ||
          opened ||
          retry.current ||
          performance.now() - lastVoice.current > 3400
        ) {
          void say(count(result) === 0 ? 'done' : phrase);
          lastVoice.current = performance.now();
        }
        retry.current = false;
      }
      clearDrag();
      lock(false);
      pick('');
      notice('');
      remember((h) => [...h.slice(-80), game]);
      setGame({ board: result, streak: streak + (folder ? flying.length : 0) });
      if (count(result) === 0)
        round.submit({
          correct: true,
          title: t('done'),
          message: t('correct'),
          given: 'sorted',
        });
      else playChrome(koda, folder ? 'clink' : 'pop');
    };
    if (folder && motion && typeof to.animate === 'function')
      pending.current = window.setTimeout(
        finish,
        275 + (flying.length - 1) * 38,
      );
    else finish();
  }
  function select(card: Card, column: number) {
    if (disabled) return;
    touch(true);
    if (helping) {
      if (card.id === focus && guide.tap(0)) {
        pick(card.id);
        notice('choose');
      }
      return;
    }
    if (
      picked &&
      board.linked &&
      !board.columns[column].some((c) => c.id === picked) &&
      board.columns[column].at(-1)?.id === card.id &&
      items[0]?.group === card.group
    ) {
      place(picked, { column });
      return;
    }
    pick(picked === card.id ? '' : card.id);
    notice('');
    if (picked !== card.id) {
      playChrome(koda, 'pop');
      void say(card.id);
    }
  }
  function down(e: PointerEvent<HTMLButtonElement>, id: string) {
    if (disabled || drag.current || !e.isPrimary || e.button !== 0) return;
    blockClick.current = false;
    if (helping) return;
    touch(true);
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      id,
      pointer: e.pointerId,
      active: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function dropAt(x: number, y: number) {
    const el = document.elementFromPoint(x, y);
    return el?.closest<HTMLElement>('[data-folder], [data-col]') ?? null;
  }
  function slide(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y;
    if (!d.active && Math.hypot(dx, dy) < 7) return;
    if (!d.active) {
      d.active = true;
      pick('');
      notice('');
      void say(d.id);
      blockClick.current = true;
    }
    for (const node of nodes(d.id)) {
      node.classList.add('cs-lift');
      node.style.transform =
        'translate(' + dx + 'px,' + dy + 'px) rotate(-3deg)';
    }
    root.current?.querySelector('.cs-over')?.classList.remove('cs-over');
    const target = dropAt(e.clientX, e.clientY);
    if (target?.dataset.folder || board.linked)
      target?.classList.add('cs-over');
  }
  function release(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    if (!d.active) return;
    const target = dropAt(e.clientX, e.clientY);
    if (target?.dataset.folder)
      place(d.id, { folder: target.dataset.folder as Group });
    else if (board.linked && target?.dataset.col)
      place(d.id, { column: Number(target.dataset.col) });
    else clearDrag();
  }
  const hint =
    tip ||
    (stuck ? 'stuck' : null) ||
    (picked && items.some((c) => c.group !== items[0]?.group)
      ? 'mixed'
      : null) ||
    (picked ? 'choose' : board.linked ? 'bottom' : 'pick');
  const height = Math.max(...board.columns.map((c) => c.length), board.count);
  const demo = stage === 0 && !touched && round.index === 1 && motion;
  useEffect(() => {
    if (!demo) return;
    const hand = root.current?.querySelector<SVGElement>('.cs-hand');
    const first = q.deal.columns[0].at(-1)!;
    const folder = root.current?.querySelector<HTMLElement>(
      '[data-folder="' + first.group + '"]',
    );
    if (!hand || !folder || !hand.animate) return;
    const a = hand.getBoundingClientRect(),
      b = folder.getBoundingClientRect();
    const lift = {
      transform:
        'translate(' +
        (b.left + b.width / 2 - a.left) +
        'px,' +
        (b.top + b.height * 0.65 - a.top) +
        'px) rotate(-15deg)',
    };
    const anim = hand.animate(
      [
        { opacity: 0, transform: 'translateY(6px)' },
        { opacity: 1, transform: 'scale(.88)', offset: 0.2 },
        { ...lift, opacity: 1, offset: 0.67 },
        { ...lift, opacity: 0, offset: 0.85 },
        { opacity: 0 },
      ],
      { duration: 2650, iterations: Infinity, easing: 'ease-in-out' },
    );
    return () => anim.cancel();
  }, [demo, q]);
  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={t('title')}
      round={round}
      totalQuestions={3}
      compactPrompt
      prompt={q.prompt ?? ''}
      hints={
        task === 'plan'
          ? [t('bottom'), t('ribbon')]
          : board.linked
            ? [t('bottom'), t('pair')]
            : [t('hint'), t('pick')]
      }
      onExit={() => koda.ui.exit()}
      iconName="shapes"
      iconTone="purple"
      together={{
        start: () => {
          pick('');
          notice('follow');
          guide.start();
        },
      }}
      onReadAloud={
        speech
          ? () => {
              round.useSupport('audio_replay');
              void say(task);
            }
          : undefined
      }
    >
      <div
        ref={root}
        lang={language}
        className="cs-board"
        data-size={board.folders.length}
        style={
          { '--n': board.folders.length, '--rows': height } as CSSProperties
        }
      >
        <div className="cs-top">
          <span>
            <Layers />
            {total - remaining} / {total}
            <span className="cs-counter">{t('sorted')}</span>
          </span>
          <span className="cs-run">
            <Zap fill="currentColor" />
            {streak} {t('streak')}
          </span>
          <button
            type="button"
            aria-label={t('undo')}
            disabled={!history.length || disabled || helping}
            onClick={() => {
              setGame(history[history.length - 1]);
              remember(history.slice(0, -1));
              pick('');
              notice('');
            }}
          >
            <Undo2 />
          </button>
        </div>
        <div className="cs-folders">
          {board.folders.map((g) => {
            const left = board.columns
              .flat()
              .filter((c) => c.group === g).length;
            const closed = left > 0 && !open.includes(g);
            return (
              <button
                type="button"
                key={g}
                data-folder={g}
                disabled={disabled || helping}
                aria-label={
                  t(g) +
                  ' ' +
                  (board.count - left) +
                  ' / ' +
                  board.count +
                  (closed ? ' · ' + t('closedName') : '')
                }
                style={{ '--h': hues[g] } as CSSProperties}
                className={
                  'cs-folder ' + (!left ? 'cs-done' : closed ? 'cs-closed' : '')
                }
                onClick={() => {
                  if (picked) place(picked, { folder: g });
                  else {
                    void say(g);
                    notice('pick');
                    touch(true);
                  }
                }}
              >
                <span className="cs-icon">
                  <Art id={groups[g][0]} />
                  <Art id={groups[g][1]} />
                </span>
                <strong>{t(g)}</strong>
                <span className="cs-dots">
                  {Array.from({ length: board.count }, (_, j) => (
                    <i key={j} className={j < board.count - left ? 'on' : ''} />
                  ))}
                </span>
                {closed && <Lock className="cs-lock" />}
                {!left && <Check className="cs-check" />}
                {celebrate === g && motion && (
                  <span aria-hidden className="cs-party">
                    {Array.from({ length: 10 }, (_, i) => (
                      <i
                        key={i}
                        style={{ '--angle': i * 36 + 'deg' } as CSSProperties}
                      />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="cs-shelf" />
        <div className="cs-rails">
          {board.columns.map((col, i) => (
            <div className="cs-lane" key={i} data-col={i}>
              {board.linked && <span className="cs-ribbon" />}
              {!col.length && board.linked && (
                <button
                  className="cs-blank"
                  type="button"
                  aria-label={t('empty')}
                  disabled={disabled || !picked || helping}
                  onClick={() => place(picked, { column: i })}
                >
                  +
                </button>
              )}
              {col.map((card, j) => (
                <button
                  key={card.id}
                  data-card={card.id}
                  type="button"
                  disabled={disabled || (helping && card.id !== focus)}
                  aria-label={t(card.id)}
                  aria-pressed={items.includes(card)}
                  className={
                    'cs-card ' +
                    (wiggle === card.id ? 'cs-wiggle ' : '') +
                    (helping && card.id === focus ? 'cs-guided' : '')
                  }
                  onPointerDown={(e) => down(e, card.id)}
                  onPointerMove={slide}
                  onPointerUp={release}
                  onPointerCancel={clearDrag}
                  onLostPointerCapture={() => {
                    if (drag.current) clearDrag();
                  }}
                  onClick={(e) => {
                    if (blockClick.current && e.detail) {
                      blockClick.current = false;
                      return;
                    }
                    select(card, i);
                  }}
                >
                  {board.linked && <i className="cs-clasp" />}
                  {card.word &&
                  letters(t(card.id)) <=
                    (LONGEST[board.folders.length] ?? 99) ? (
                    <span>{t(card.id)}</span>
                  ) : (
                    <Art id={card.id} />
                  )}
                  {demo && i === 0 && j === col.length - 1 && (
                    <Hand className="cs-hand" fill="white" />
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="cs-status" role="status">
          {t(hint)}
        </div>
      </div>
    </SkillRound>
  );
}
