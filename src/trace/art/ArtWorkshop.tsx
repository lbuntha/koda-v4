import { ArtRound } from './rewards';
import { UIRewardIcon } from '../../components/ui/UIRewardIcon';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Blend, Brush, Check, Download, Eye, Grid3x3, Lightbulb, PaintBucket, Palette, Pencil, Redo2, RotateCcw, Undo2 } from 'lucide-react';
import { UIButton, UIModal } from '../../components/ui';
import { useT } from '../../lib/i18n';
import { sayAny, stop } from '../../library/voice';
import { activeLearnerId } from '../../lib/learning';
import { Crayons, Dock, DockButton, DrawHeader, DrawHint, DrawStage, PaintDock, RoundTool, SizeDots } from '../ui/DrawParts';
import { OwnPageMaker } from '../paint/OwnPageMaker';
import { playSound } from '../../utils/audio';
import { Gallery, sharePicture } from '../paint/gallery';
import { crayonHex, PALETTE } from '../paint/palette';
import type { AgeBand } from '../geometry/types';
import { ArtCanvas, Ink, line, picture, type Mark } from './ArtCanvas';
import { AGE_GROUPS, byAge, outline, wordIn } from './pictures';
import { IDEAS, closed, drawnShape, guideDots, judge, mix, pathOf, primaries, shapeSay, stages, type Activity, type Primary, type Stage } from './projects';
import { TraceProgress } from '../progress/store';
import { isDone } from '../home';
import type { AgeRange } from '../../lib/ages';
import type { Point, TraceItem } from '../geometry/types';

type Action = { mark: Mark } | { area: number; color: string };
/** The finished picture; with `only`, the part being drawn stands out from the rest. */
export function Preview({ item, only }: { item: TraceItem; only?: number }) {
  const paths = useMemo(() => item.strokes.map((s) => pathOf(outline(s)) + 'Z'), [item.strokes]);
  return (
    <svg viewBox="0 0 1000 1000" aria-hidden className="size-full">
      {paths.map((d, i) => (
        <path
          key={i}
          d={d}
          fill={crayonHex(item.paint?.steps[i]?.color ?? 'sky')}
          stroke="#35285f"
          strokeWidth="24"
          strokeLinejoin="round"
          opacity={only === undefined || only === i ? 1 : 0.2}
        />
      ))}
    </svg>
  );
}

const tile =
  'relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-3xl border border-line bg-gradient-to-br to-surface p-2 text-center text-sm font-extrabold text-ink shadow-sm transition hover:shadow-md sm:text-base';

/** Brush widths, thinnest first. */
const WIDTHS = [12, 28, 50, 90] as const;

/** The shapes of a picture in the order they are drawn: what is done, what is now, what comes next. */
function ShapeStrip({ item, at, allDone }: { item: TraceItem; at: number; allDone: boolean }) {
  const { t } = useT();
  return (
    <ol className="flex justify-center gap-1.5" aria-label={t('trace.stepProgress', { n: at + 1, total: item.strokes.length })}>
      {item.strokes.map((s, i) => {
        const done = allDone || i < at;
        const pts = outline(s);
        const xs = pts.map((p) => p.x);
        const ys = pts.map((p) => p.y);
        const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 1.25;
        const box = [(Math.min(...xs) + Math.max(...xs) - size) / 2, (Math.min(...ys) + Math.max(...ys) - size) / 2, size, size];
        return (
          <li
            key={s.id}
            aria-current={i === at && !allDone ? 'step' : undefined}
            className={`relative aspect-square min-w-0 max-w-12 flex-1 rounded-xl bg-surface p-1 transition ${
              i === at && !allDone ? 'ring-[3px] ring-indigo-500' : 'ring-1 ring-line'
            } ${done || i === at ? '' : 'opacity-50'}`}
          >
            <svg viewBox={box.join(' ')} aria-hidden className="size-full">
              <path
                d={pathOf(pts) + 'Z'}
                fill={done ? crayonHex(item.paint?.steps[i]?.color ?? 'sky') : 'none'}
                stroke="#6d5bd0"
                strokeWidth={size * 0.06}
                strokeLinejoin="round"
              />
            </svg>
            {done && (
              <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-emerald-600 text-white motion-safe:animate-[trace-pop_200ms_ease-out]">
                <Check className="size-3" />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Pictures to draw: the ones for the child's age, the other ages behind "More pictures". `first` is offered at the front of its group. */
export function ArtShelf({ items, age, first, onOpen, onPhoto }: { items: TraceItem[]; age: number | null; first?: string; onOpen: (activity: Activity) => void; onPhoto(item: TraceItem): void }) {
  const [all, setAll] = useState(false);
  const { t, language } = useT();
  const groups = useMemo(() => byAge([...items].sort((a, b) => Number(b.id === first) - Number(a.id === first)), age), [items, age, first]);
  const label = (ages: AgeRange) =>
    ages === AGE_GROUPS[AGE_GROUPS.length - 1] ? t('artFlow.agesUp', { from: ages[0] }) : t('artFlow.ages', { from: ages[0], to: ages[1] });
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-black text-ink">{t('trace.home.draw')}</h2>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6">
        <button type="button" className={tile + ' from-play-ground'} onClick={() => onOpen('free')}>
          <Brush className="my-2 size-9 text-violet-600" />
          {t('artFlow.free')}
        </button>
        <button type="button" className={tile + ' from-play-ground'} onClick={() => onOpen('mix')}>
          <svg viewBox="0 0 100 100" aria-hidden className="size-13">
            <g opacity=".9">
              <circle cx="36" cy="37" r="28" fill={crayonHex('red')} />
              <circle cx="66" cy="39" r="28" fill={crayonHex('yellow')} />
              <circle cx="51" cy="64" r="28" fill={crayonHex('blue')} />
            </g>
          </svg>
          {t('artFlow.mix')}
        </button>
        <OwnPageMaker onMade={onPhoto} className={tile + ' from-play-ground'} />
        {(all ? groups : groups.slice(0, 1)).map((g) => (
          <Fragment key={g.ages[0]}>
            {all && <h3 className="col-span-full mt-1 font-bold text-body">{label(g.ages)}</h3>}
            {g.items.map((item) => (
              <button type="button" key={item.id} className={tile + ' from-play-sky'} onClick={() => onOpen(item)}>
                <span className="size-16 sm:size-24">
                  <Preview item={item} />
                </span>
                {wordIn(item.guided?.title, language)}
                {isDone(TraceProgress.get(item.id)) && (
                  <span role="img" aria-label={t('trace.status.canDraw')} className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-emerald-600 text-white">
                    <Check className="size-4" />
                  </span>
                )}
              </button>
            ))}
          </Fragment>
        ))}
      </div>
      {!all && groups.length > 1 && (
        <div className="flex justify-center">
          <UIButton variant="ghost" size="sm" onClick={() => setAll(true)}>
            {t('trace.home.morePictures')}
          </UIButton>
        </div>
      )}
    </section>
  );
}

export function Mixer({ onUse }: { onUse(color: string): void }) {
  const { t, language } = useT();
  const mixHint = t('artFlow.mixHint');
  useEffect(() => {
    void sayAny(mixHint, language);
    return () => stop();
  }, [language, mixHint]);
  const [first, setFirst] = useState<Primary>();
  const [second, setSecond] = useState<Primary>();
  const result = first && second ? mix(first, second) : null;
  const title = result
    ? t('artFlow.recipe', {
        a: t('paint.color.' + first),
        b: t('paint.color.' + second),
        color: t('paint.color.' + result),
      })
    : t('artFlow.mixHint');
  return (
    <div className="space-y-4 text-center">
      <p role="status" className="font-bold text-ink">
        {title}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        {primaries.map((id) => (
          <button
            type="button"
            key={id}
            disabled={id === first && !second}
            className="flex min-w-16 flex-col items-center gap-1 rounded-2xl p-2 font-bold text-ink disabled:ring-2 disabled:ring-violet-500"
            onClick={() => {
              if (!first || second) {
                setFirst(id);
                setSecond(undefined);
                void sayAny(t('paint.color.' + id), language);
              } else {
                setSecond(id);
                void sayAny(
                  t('artFlow.recipe', {
                    a: t('paint.color.' + first),
                    b: t('paint.color.' + id),
                    color: t('paint.color.' + mix(first, id)),
                  }),
                  language,
                );
              }
            }}
          >
            <span className="size-14 rounded-full shadow-inner" style={{ backgroundColor: crayonHex(id) }} />
            {t('paint.color.' + id)}
          </button>
        ))}
      </div>
      {first && second && result && (
        <svg viewBox="0 0 160 100" aria-hidden className="mx-auto h-28">
          <defs>
            <clipPath id="art-mix">
              <circle cx="56" cy="50" r="44" />
            </clipPath>
          </defs>
          <circle cx="56" cy="50" r="44" fill={crayonHex(first)} />
          <circle cx="104" cy="50" r="44" fill={crayonHex(second)} />
          <circle cx="104" cy="50" r="44" fill={crayonHex(result)} clipPath="url(#art-mix)" />
        </svg>
      )}
      {result && (
        <UIButton onClick={() => onUse(result)}>
          <span className="size-6 rounded-full ring-2 ring-white" style={{ backgroundColor: crayonHex(result) }} />
          {t('paint.useColor', { color: t('paint.color.' + result) })}
        </UIButton>
      )}
    </div>
  );
}

const GRID_KEY = 'koda.artGrid';
const gridWanted = () => {
  try {
    return localStorage.getItem(GRID_KEY) === '1';
  } catch {
    return false;
  }
};

const lineColor = '#30274b';

export function ArtWorkshop({
  activity,
  band,
  source,
  onBack,
  onPaint,
}: {
  /** The collection the picture was opened from; Koda's own pictures have none. */
  source?: { collectionId: string; ages?: AgeRange | null };
  onPaint(item: TraceItem): void;
  activity: Activity;
  band: AgeBand;
  onBack(): void;
}) {
  const { t, language } = useT();
  const project = typeof activity === 'string' ? null : activity;
  const [round] = useState(() => (project ? new ArtRound({ ...project, title: wordIn(project.guided?.title, language) || project.title }, source) : null));
  const [coins, setCoins] = useState(0);
  useEffect(() => () => round?.recorder.abandon(), [round]);
  const model = useMemo(
    () =>
      project
        ? project.strokes.map((s, i) => ({
            name: s.id,
            say: wordIn(project.guided?.say[i], language) || s.instruction || '',
            shape: shapeSay(s.nodes),
            color: project.paint?.steps[i]?.color ?? 'sky',
            nodes: guideDots(s.nodes),
            points: outline(s),
          }))
        : [],
    [project, language],
  );
  const [stage, setStage] = useState<Stage>(project ? 'watch' : 'create');
  const [index, setIndex] = useState(0);
  const [replay, restart] = useState(0);
  const [miss, setMiss] = useState(0);
  /** The practised shapes as this child drew them: their lines stay in the finished picture. */
  const [drawn, setDrawn] = useState<Record<number, { ink: Mark[]; area: Point[] }>>({});
  /** A line that went astray: it fades away instead of staying in the picture. */
  const [astray, setAstray] = useState<{ id: number; marks: Mark[] }>();
  /** The side still to draw, shown as dots once most of the shape is there. */
  const [gap, setGap] = useState<Point[]>();
  const [grid, setGrid] = useState(gridWanted);
  const [sheet, setSheet] = useState(false);
  const [idea, setIdea] = useState(() => new Date().getDate() % IDEAS);
  const [history, setHistory] = useState<Action[]>([]);
  const [redo, setRedo] = useState<Action[]>([]);
  const [color, setColor] = useState('blue');
  const [tool, setTool] = useState<'brush' | 'fill' | 'eraser'>(project ? 'fill' : 'brush');
  const [width, setWidth] = useState<number>(band === 'A' ? WIDTHS[2] : WIDTHS[1]);
  const [mixing, setMixing] = useState(activity === 'mix');
  const [leaving, setLeaving] = useState(false);
  const [saved, setSaved] = useState<Blob>();
  const [saving, setSaving] = useState(false);
  const [kept, setKept] = useState(false);
  const [failed, setFailed] = useState(false);
  const [allColors, setAllColors] = useState(band !== 'A');
  const [learner] = useState(activeLearnerId);
  const svg = useRef<SVGSVGElement>(null);
  const current = model[index];
  const watch = stage === 'watch',
    follow = stage === 'follow',
    practice = stage === 'practice',
    create = stage === 'create',
    done = stage === 'celebrate';
  const title = project ? wordIn(project.guided?.title, language) || project.title : t('artFlow.' + activity);
  // Practice asks a little more with age: a dotted line, then dots to join, then only a picture to copy.
  const helped = band === 'A' || miss >= 2;
  const copying = practice && band !== 'A';
  const practiceHint = 'artFlow.' + (helped ? 'practiceHint' : band === 'B' ? 'dotsHint' : 'lookHint');
  const hintKey = watch
    ? null
    : follow || practice
      ? miss >= 2
        ? 'retry'
        : miss === 1
          ? 'almost'
          : history.length
            ? 'partDone'
            : null
      : done
        ? 'finished'
        : project && tool === 'fill'
          ? 'paintHint'
          : activity === 'free'
            ? 'idea' + (idea + 1)
            : 'freeHint';
  const hint = hintKey ? t('artFlow.' + hintKey) : current.say;
  /** The line itself when it is recorded, else the shared line for its shape — so a thousand pictures need only a few recordings. */
  const turn = useRef(0);
  const fallback = hintKey ? '' : t('artFlow.' + current.shape);
  const speak = useCallback(async () => {
    const mine = ++turn.current;
    if (await sayAny(hint, language)) return true;
    return mine === turn.current && fallback ? sayAny(fallback, language) : false;
  }, [hint, fallback, language]);
  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    if (mixing || leaving || (watch && animated)) return;
    let active = true;
    const spoken = speak();
    let timer: number | undefined;
    if (watch) {
      // Give both the stroke animation and the recorded instruction time to finish.
      const drawn = new Promise<void>(resolve => {
        timer = window.setTimeout(resolve, band === 'A' ? 2050 : 1550);
      });
      void Promise.allSettled([spoken, drawn]).then(() => {
        if (!active) return;
        if (index + 1 < model.length) setIndex(index + 1);
        else setAnimated(true);
      });
    }
    return () => {
      active = false;
      turn.current++;
      window.clearTimeout(timer);
      stop();
    };
  }, [watch, index, model.length, band, replay, animated, leaving, speak, mixing, stage]);
  const fills = new Map(history.flatMap((a) => ('area' in a ? [[a.area, a.color] as const] : [])));
  const marks = history.flatMap((a) => ('mark' in a ? [a.mark] : []));
  function add(action: Action) {
    setHistory((prev) => [...prev, action]);
    setRedo([]);
    setFailed(false);
  }
  function begin(next: Stage) {
    setIndex(0);
    setStage(next);
    if (next === 'practice') setDrawn({});
    setMiss(0);
    setHistory([]);
    setRedo([]);
    setAstray(undefined);
    setGap(undefined);
    setAnimated(false);
  }
  function draw(mark: Mark) {
    if (create) {
      add({ mark });
      return;
    }
    const attempt = [...marks, mark];
    const judged = judge(current.points, attempt.map((m) => m.points), band, copying);
    if (judged.kind === 'tap') return;
    setGap(judged.kind === 'part' ? judged.gap : undefined);
    if (judged.kind === 'part') {
      add({ mark });
      setMiss(0);
      return;
    }
    if (judged.kind === 'miss') {
      // Still tidying the shape just finished: not a mistake on this one.
      const before = !marks.length && (index > 0 || practice) ? model[(index || model.length) - 1] : null;
      if (before && judge(before.points, [mark.points], band).kind !== 'miss') return;
      round?.recorder.strokeMissed(practice ? 'faded' : 'guided', 'path');
      // Tracing keeps the good lines; a copied shape is judged whole, so it starts again.
      setAstray({ id: Date.now(), marks: judged.all || copying ? attempt : [mark] });
      if (judged.all || copying) setHistory([]);
      setRedo([]);
      setMiss((m) => m + 1);
      playSound('hint');
      return;
    }
    const { score } = judged;
    setAstray(undefined);
    if (practice) {
      const alone = judge(current.points, [mark.points], band, copying).kind === 'done';
      const lines = (alone ? [mark] : attempt).map((m) => m.points);
      const ink = [...lines, ...closed(lines)].map((points) => ({ points, color: lineColor, width: 15 }));
      setDrawn((all) => ({ ...all, [index]: { ink, area: drawnShape(current.points, ink.map((m) => m.points)) } }));
    }
    const paid = round?.accept(practice, index, score);
    if (paid) setCoins(paid);
    playSound('clink');
    if (index + 1 === model.length) begin(follow ? 'practice' : 'create');
    else {
      setIndex(index + 1);
      setHistory([]);
      setRedo([]);
      setMiss(0);
    }
  }
  async function finish() {
    if (!svg.current || saving) return;
    setSaving(true);
    try {
      const png = await picture(svg.current);
      const paintedAt = Date.now();
      const ok = await Gallery.save({
        itemId: 'sketch-' + paintedAt.toString(36),
        learnerId: learner,
        title,
        paintedAt,
        png,
        accuracy: 0,
        stars: 0,
        ownColours: true,
        localOnly: true,
      });
      setKept(ok);
      setSaved(png);
      setStage('celebrate');
      playSound('success');
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }
  const swatches = PALETTE.filter(
    (c) => allColors || ['red', 'yellow', 'blue', 'green', 'purple', 'black', color].includes(c.id),
  );
  function undo() {
    if (!history.length) return;
    setRedo([...redo, history[history.length - 1]]);
    setHistory(history.slice(0, -1));
    setGap(undefined);
  }
  const sizeDots = (
    <SizeDots<number> sizes={WIDTHS.map((w, i) => ({ id: w, width: w, label: `${t('paint.size')} ${i + 1}` }))} value={width} onChange={setWidth} />
  );
  const gridButton = (
    <DockButton
      icon={<Grid3x3 />}
      label={t('artFlow.grid')}
      on={grid}
      onClick={() => {
        setGrid(!grid);
        try {
          localStorage.setItem(GRID_KEY, grid ? '0' : '1');
        } catch {
          /* Kept for this visit only. */
        }
      }}
    />
  );
  const demo = watch || ((practice || follow) && miss >= 2);
  return (
    <DrawStage
      header={
        <DrawHeader
          title={title}
          steps={project ? stages.map((x) => t('artFlow.' + x)) : undefined}
          at={stages.indexOf(stage)}
          allDone={done}
          backDisabled={saving}
          onBack={() =>
            !done && (history.length || (index > 0 && !watch) || practice || (create && project)) ? setLeaving(true) : onBack()
          }
          beside={
            coins > 0 && (
              <span role="status" className="flex items-center gap-1 font-bold text-ink" aria-label={t('round.coinsEarned')}>
                <UIRewardIcon kind="coins" size={22} />+{coins}
              </span>
            )
          }
        />
      }
      hint={
        <DrawHint
          words={hint}
          how={(follow || practice) && miss < 2 ? t(practice ? practiceHint : 'artFlow.followHint') : undefined}
          onListen={() => (watch && !animated ? restart((n) => n + 1) : void speak())}
          picture={
            project &&
            !watch &&
            !done && (
              <span className="size-16 shrink-0">
                <Preview item={project} only={create ? undefined : index} />
              </span>
            )
          }
        >
          {create && activity === 'free' && (
            <RoundTool label={t('artFlow.newIdea')} onClick={() => setIdea((idea + 1) % IDEAS)}>
              <Lightbulb />
            </RoundTool>
          )}
        </DrawHint>
      }
      parts={project && !create && !done && <ShapeStrip item={project} at={index} allDone={watch && animated} />}
      paper={
          <ArtCanvas
            marks={marks}
            canvas={svg}
            locked={watch || done || saving}
            finished={done}
            grid={grid}
            tools={!create || project ? 'none' : band === 'A' ? 'paper' : 'all'}
            fill={create && tool === 'fill'}
            color={create ? (tool === 'eraser' ? '#ffffff' : crayonHex(color)) : '#7c3aed'}
            width={create ? width : 22}
            onMark={draw}
            onFill={(area) => add({ area, color })}
          >
            {model.map((p, i) => {
              const complete = create || done || i < index || (watch && animated);
              if (!complete && i !== index) return null;
              const own = complete && !watch && !follow ? drawn[i] : undefined;
              const path = pathOf(own?.area ?? p.points) + 'Z';
              return (
                <g key={p.name}>
                  {complete ? (
                    <path
                      data-area={i}
                      d={path}
                      fill={watch ? crayonHex(p.color) : fills.has(i) ? crayonHex(fills.get(i)!) : 'white'}
                      stroke={own ? 'none' : lineColor}
                      strokeWidth="15"
                      strokeLinejoin="round"
                    />
                  ) : null}
                  {own && <g pointerEvents="none">{own.ink.map((mark, k) => <Ink key={k} mark={mark} />)}</g>}
                  {!complete && (
                    <>
                      {practice && !helped ? (
                        band === 'B' &&
                        p.nodes.map((n, k) => <circle key={k} cx={n.x} cy={n.y} r="16" fill="#8b5cf6" />)
                      ) : (
                        <path
                          d={path}
                          fill="none"
                          stroke={practice ? '#a78bfa' : '#c4b5fd'}
                          strokeWidth={practice ? 13 : band === 'A' ? 64 : 45}
                          strokeDasharray={practice ? '16 18' : undefined}
                          strokeLinejoin="round"
                        />
                      )}
                      {demo && (
                        <path
                          key={replay}
                          d={path}
                          pathLength="1"
                          strokeDasharray="1"
                          stroke="#7c3aed"
                          strokeWidth="20"
                          fill="none"
                          strokeLinecap="round"
                        >
                          <animate
                            attributeName="stroke-dashoffset"
                            from="1"
                            to="0"
                            dur={band === 'A' ? '1.7s' : '1.2s'}
                            fill="freeze"
                          />
                        </path>
                      )}
                      {/* Which way to go: a dot runs along the line until the child starts */}
                      {!watch && !demo && (follow || helped) && !history.length && (
                        <circle r="17" fill="#059669" opacity="0.75" className="group-data-[drawing]:hidden motion-reduce:hidden">
                          <animateMotion path={path} dur="4s" repeatCount="indefinite" />
                        </circle>
                      )}
                      {!watch && (
                        <circle
                          cx={p.points[0].x}
                          cy={p.points[0].y}
                          r="29"
                          fill="#059669"
                          stroke="white"
                          strokeWidth="8"
                        />
                      )}
                    </>
                  )}
                </g>
              );
            })}
            <g pointerEvents="none">
              {marks.map((mark, i) => (
                <Ink key={i} mark={mark} />
              ))}
              {gap && history.length > 0 && !create && (
                <polyline points={line(gap)} fill="none" stroke="#059669" strokeWidth="16" strokeDasharray="1 28" strokeLinecap="round" />
              )}
              {astray && (
                <g key={astray.id} opacity="0">
                  <animate attributeName="opacity" from="0.6" to="0" begin="indefinite" dur="0.9s" ref={(el: SVGAnimateElement | null) => el?.beginElement?.()} />
                  {astray.marks.map((mark, i) => (
                    <Ink key={i} mark={mark} />
                  ))}
                </g>
              )}
            </g>
          </ArtCanvas>
      }
      tools={
        done ? (
          <Dock>
            <p className="flex items-center justify-center gap-3 px-2 text-center font-bold text-ink">
              {coins > 0 && (
                <span className="flex shrink-0 items-center gap-1 text-xl">
                  <UIRewardIcon kind="coins" size={30} />+{coins}
                </span>
              )}
              {t(kept ? 'artFlow.saved' : 'artFlow.failed')}
            </p>
            <div className="flex gap-1">
              {saved && <DockButton icon={<Download />} label={t('paint.save')} onClick={() => void sharePicture(saved, title)} />}
              <DockButton icon={<Brush />} label={t('paint.keepColouring')} onClick={() => setStage('create')} />
            </div>
            <UIButton size="lg" icon={<Check />} onClick={onBack}>
              {t('trace.action.backToList')}
            </UIButton>
          </Dock>
        ) : create ? (
          <>
            {failed && <p role="alert">{t('artFlow.failed')}</p>}
            <PaintDock
              crayons={
                <Crayons
                  crayons={swatches.map((c) => ({ id: c.id, hex: c.hex, label: t('paint.color.' + c.id) }))}
                  value={tool === 'eraser' ? null : color}
                  big
                  onPick={(id) => {
                    setColor(id);
                    if (tool === 'eraser') setTool('brush');
                    if (band === 'A') void sayAny(t('paint.color.' + id), language);
                  }}
                />
              }
              tool={tool}
              fill={Boolean(project)}
              onTool={setTool}
              sizes={sizeDots}
              canUndo={history.length > 0}
              onUndo={undo}
              onMore={() => setSheet(true)}
              done={{ label: t('paint.imDone'), disabled: !history.length || saving, onClick: () => void finish() }}
            />
          </>
        ) : (
          <Dock>
            <div className="flex gap-1">
              {gridButton}
              {watch ? (
                project && <DockButton icon={<PaintBucket />} label={t('artFlow.paintNow')} onClick={() => onPaint(project)} />
              ) : (
                <DockButton icon={<Undo2 />} label={t('paint.undo')} disabled={!history.length} onClick={undo} />
              )}
              <DockButton
                icon={<Eye />}
                label={t('trace.action.watchAgain')}
                onClick={() => {
                  if (watch) {
                    setIndex(0);
                    setAnimated(false);
                  } else {
                    round?.recorder.support('walkthrough');
                    setMiss(2);
                  }
                  restart((n) => n + 1);
                }}
              />
              {!watch && (
                <DockButton
                  icon={<RotateCcw />}
                  label={t('trace.action.tryAgain')}
                  onClick={() => {
                    // Everything drawn in this step goes, and it starts from the first shape.
                    round?.restart(practice);
                    begin(stage);
                  }}
                />
              )}
            </div>
            {watch && (
              <UIButton size="lg" icon={<Pencil />} onClick={() => begin('follow')}>
                {t('artFlow.follow')}
              </UIButton>
            )}
          </Dock>
        )
      }
    >
      {/* What the tray has no room for */}
      <UIModal isOpen={sheet} onClose={() => setSheet(false)} title={t('paint.more')} tone="plain">
        <div className="flex flex-col gap-4">
          {sizeDots}
          <div className="grid grid-cols-2 gap-2">
            {gridButton}
            <DockButton
              icon={<Redo2 />}
              label={t('artFlow.redo')}
              disabled={!redo.length}
              onClick={() => {
                setHistory([...history, redo[redo.length - 1]]);
                setRedo(redo.slice(0, -1));
              }}
            />
            <DockButton
              icon={<Blend />}
              label={t('artFlow.mix')}
              onClick={() => {
                setSheet(false);
                setMixing(true);
              }}
            />
            {band === 'A' && <DockButton icon={<Palette />} label={t('paint.crayons')} on={allColors} onClick={() => setAllColors(!allColors)} />}
          </div>
        </div>
      </UIModal>
      <UIModal isOpen={mixing} onClose={() => setMixing(false)} title={t('artFlow.mix')}>
        <Mixer
          onUse={(id) => {
            setColor(id);
            setMixing(false);
            if (tool === 'eraser') setTool('brush');
          }}
        />
      </UIModal>
      <UIModal isOpen={leaving} onClose={() => setLeaving(false)} title={t('artFlow.leave')}>
        <div className="flex flex-wrap gap-2">
          {create && history.length > 0 && (
            <UIButton
              onClick={() => {
                setLeaving(false);
                void finish();
              }}
            >
              {t('artFlow.saveIt')}
            </UIButton>
          )}
          <UIButton variant={create && history.length ? 'secondary' : 'primary'} onClick={() => setLeaving(false)}>{t('trace.action.continue')}</UIButton>
          <UIButton variant="secondary" onClick={onBack}>
            {t('trace.action.backToList')}
          </UIButton>
        </div>
      </UIModal>
    </DrawStage>
  );
}
