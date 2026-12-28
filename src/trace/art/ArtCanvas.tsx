import { useRef, useState, type PointerEvent, type RefObject, type ReactNode } from 'react';
import { Hand, Maximize, Minus, Plus, RectangleHorizontal, RectangleVertical, Square } from 'lucide-react';
import { FitBox } from '../ui/DrawParts';
import { useT } from '../../lib/i18n';
import type { Point } from '../geometry/types';

export const papers = { square: [1000, 1000], portrait: [1000, 1350], landscape: [1500, 1000] } as const;
type Paper = keyof typeof papers;
export type Mark = { color: string; width: number; points: Point[] };
export const paperBox = (paper: Paper) => {
  const [w, h] = papers[paper];
  return { x: (1000 - w) / 2, y: (1000 - h) / 2, w, h };
};
export const line = (pts: Point[]) => pts.map((p) => p.x + ',' + p.y).join(' ');

export function Ink({ mark }: { mark: Mark }) {
  const p = mark.points;
  return p.length === 1 ? (
    <circle cx={p[0].x} cy={p[0].y} r={mark.width / 2} fill={mark.color} />
  ) : (
    <polyline
      points={line(p)}
      stroke={mark.color}
      strokeWidth={mark.width}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  );
}

export async function picture(svg: SVGSVGElement) {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const [x, y, w, h] = svg.dataset.paper!.split(' ').map(Number);
  clone.setAttribute('viewBox', [x, y, w, h].join(' '));
  const scale = Math.min(1, 1600 / Math.max(w, h));
  clone.setAttribute('width', String(Math.ceil(w * scale)));
  clone.setAttribute('height', String(Math.ceil(h * scale)));
  clone.removeAttribute('class');
  clone.removeAttribute('style');
  // The grid helps the child draw; it is not part of the picture.
  clone.querySelector('[data-grid]')?.remove();
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, img.width, img.height);
    ctx.drawImage(img, 0, 0);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG')))),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const home = { x: 500, y: 500, z: 1 };
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

export function ArtCanvas({
  marks,
  canvas,
  children,
  color,
  width,
  onMark,
  locked,
  fill,
  onFill,
  finished,
  tools: showTools,
  grid,
}: {
  marks: Mark[];
  canvas: RefObject<SVGSVGElement | null>;
  children: ReactNode;
  color: string;
  width: number;
  onMark(mark: Mark): void;
  locked: boolean;
  fill: boolean;
  onFill(index: number): void;
  finished: boolean;
  /** Squares to help with size and place. Drawn over the shapes so it shows on coloured ones too; never saved. */
  grid: boolean;
  /** Paper shapes, and zoom as well for older children. Zooming with two fingers needs the buttons that undo it. */
  tools: 'none' | 'paper' | 'all';
}) {
  const { t } = useT();
  const [paper, setPaper] = useState<Paper>('square');
  const [camera, setView] = useState(home);
  const view = finished ? home : camera;
  const [hand, setHand] = useState(false);
  const [live, setLive] = useState<Mark>();
  const active = useRef<Mark | null>(null);
  const fingers = useRef(new Map<number, Point>());
  const gesture = useRef(false);
  const area = useRef(-1);
  // Grow the paper to contain existing ink when changing orientation.
  const [factor, setFactor] = useState(1);
  const base = paperBox(paper);
  function resize(id: Paper) {
    const target = paperBox(id);
    let next = 1;
    for (const mark of marks)
      for (const p of mark.points)
        next = Math.max(
          next,
          (2 * Math.abs(p.x - 500) + mark.width) / target.w,
          (2 * Math.abs(p.y - 500) + mark.width) / target.h,
        );
    setFactor(next);
    setPaper(id);
    setView(home);
    setHand(false);
  }
  const w = Math.round(base.w * factor),
    h = Math.round(base.h * factor);
  function move(x: number, y: number, zoom: number) {
    const z = clamp(zoom, 1, 5);
    const dx = (w * (1 - 1 / z)) / 2,
      dy = (h * (1 - 1 / z)) / 2;
    setView({ x: clamp(x, 500 - dx, 500 + dx), y: clamp(y, 500 - dy, 500 + dy), z });
  }
  type Event = PointerEvent<SVGSVGElement>;
  const client = (e: Event) => ({ x: e.clientX, y: e.clientY });
  const point = (e: Event) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
    return { x: clamp(Math.round(p.x), 500 - w / 2, 500 + w / 2), y: clamp(Math.round(p.y), 500 - h / 2, 500 + h / 2) };
  };
  function cancel() {
    active.current = null;
    setLive(undefined);
    area.current = -1;
  }
  function down(e: Event) {
    if (e.button !== 0) return;
    // A resting palm or a second finger never costs a child the line they are drawing.
    const drawing = (active.current?.points.length ?? 0) > 6;
    if (fingers.current.size && (drawing || showTools !== 'all')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, client(e));
    if (fingers.current.size > 1 || hand || locked) {
      gesture.current = true;
      cancel();
      return;
    }
    gesture.current = false;
    if (fill) {
      area.current = Number((e.target as Element).getAttribute('data-area') ?? -1);
      return;
    }
    active.current = { color, width, points: [point(e)] };
    setLive(active.current);
  }
  function drag(e: Event) {
    const fingersNow = fingers.current;
    if (!fingersNow.has(e.pointerId)) return;
    const [a, b] = [...fingersNow.values()];
    fingersNow.set(e.pointerId, client(e));
    if (gesture.current) {
      const [c, d] = [...fingersNow.values()];
      const from = b ? mid(a, b) : a,
        to = d ? mid(c, d) : c;
      const ratio = b && d ? distance(c, d) / Math.max(1, distance(a, b)) : 1;
      const scale = e.currentTarget.getScreenCTM()!.a;
      move(view.x - (to.x - from.x) / scale, view.y - (to.y - from.y) / scale, view.z * ratio);
      return;
    }
    const mark = active.current;
    if (!mark) return;
    const p = point(e);
    if (distance(mark.points[mark.points.length - 1], p) < 1) return;
    mark.points.push(p);
    setLive({ ...mark });
  }
  function up(e: Event) {
    if (!fingers.current.has(e.pointerId)) return;
    drag(e);
    fingers.current.delete(e.pointerId);
    if (!gesture.current && !locked) {
      if (fill && area.current >= 0) onFill(area.current);
      if (active.current) {
        onMark(active.current);
      }
    }
    cancel();
  }
  const tools =
    'grid size-11 shrink-0 place-items-center rounded-xl text-ink hover:bg-surface-muted disabled:opacity-35 aria-pressed:bg-violet-100 aria-pressed:text-violet-800';
  return (
    <>
      {showTools !== 'none' && !finished && (
        <div className="flex flex-wrap items-center justify-center rounded-2xl bg-surface ring-1 ring-line [@media(orientation:landscape)_and_(max-height:540px)]:hidden">
          {(
            [
              ['square', Square],
              ['portrait', RectangleVertical],
              ['landscape', RectangleHorizontal],
            ] as const
          ).map(([id, Icon]) => (
            <button
              key={id}
              type="button"
              className={tools}
              aria-pressed={paper === id}
              aria-label={t('artFlow.' + id)}
              onClick={() => {
                if (paper !== id) resize(id);
              }}
            >
              <Icon size={19} />
            </button>
          ))}
          {showTools === 'all' && (
            <>
          <span className="mx-1 h-5 border-l border-line" />
          <button
            type="button"
            className={tools}
            aria-label={t('artFlow.out')}
            disabled={view.z <= 1}
            onClick={() => move(view.x, view.y, view.z - 0.5)}
          >
            <Minus size={18} />
          </button>
          <button
            type="button"
            className={tools}
            aria-label={t('artFlow.in')}
            disabled={view.z >= 5}
            onClick={() => move(view.x, view.y, view.z + 0.5)}
          >
            <Plus size={18} />
          </button>
          <button
            type="button"
            className={tools}
            aria-label={t('artFlow.pan')}
            aria-pressed={hand}
            onClick={() => setHand(!hand)}
          >
            <Hand size={18} />
          </button>
          <button
            type="button"
            className={tools}
            aria-label={t('paint.fit')}
            onClick={() => {
              setView(home);
              setHand(false);
            }}
          >
            <Maximize size={18} />
          </button>
            </>
          )}
        </div>
      )}
      <FitBox ratio={w / h}>
        <svg
          ref={canvas}
          role="img"
          aria-label={t('paint.slate')}
          data-paper={[500 - w / 2, 500 - h / 2, w, h].join(' ')}
          viewBox={[view.x - w / view.z / 2, view.y - h / view.z / 2, w / view.z, h / view.z].join(' ')}
          data-drawing={live ? '' : undefined}
          style={{ cursor: hand ? 'grab' : 'crosshair' }}
          className="group block size-full touch-none select-none rounded-3xl bg-white ring-1 ring-line"
          onPointerDown={down}
          onPointerMove={drag}
          onPointerUp={up}
          onLostPointerCapture={(e) => {
            if (fingers.current.delete(e.pointerId)) cancel();
          }}
          onPointerCancel={(e) => {
            fingers.current.delete(e.pointerId);
            cancel();
          }}
        >
          {children}
          {grid && !finished && (
            <g data-grid pointerEvents="none" stroke="#0369a1">
              {Array.from({ length: Math.ceil(w / 200) * 2 + 1 }, (_, i) => 500 + (i - Math.ceil(w / 200)) * 100).map((x) => (
                <line key={'x' + x} x1={x} x2={x} y1={500 - h / 2} y2={500 + h / 2} strokeWidth={x === 500 ? 5 : 3} opacity={x === 500 ? 0.4 : 0.2} />
              ))}
              {Array.from({ length: Math.ceil(h / 200) * 2 + 1 }, (_, i) => 500 + (i - Math.ceil(h / 200)) * 100).map((y) => (
                <line key={'y' + y} y1={y} y2={y} x1={500 - w / 2} x2={500 + w / 2} strokeWidth={y === 500 ? 5 : 3} opacity={y === 500 ? 0.4 : 0.2} />
              ))}
            </g>
          )}
          {live && <Ink mark={live} />}
        </svg>
      </FitBox>
    </>
  );
}
