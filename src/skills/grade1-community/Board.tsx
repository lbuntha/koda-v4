import { useRef } from 'react';
import {
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Circle,
  Star,
  Triangle,
  Square,
  MapPin,
  X,
  Flag,
} from 'lucide-react';
import { Picture } from '../kit/early/Picture';
import {
  type Question,
  shapes,
  directions,
  offsets,
  last,
  locationName,
  t,
  walking,
} from './questions';

function Tile({ name }: { name: string }) {
  const Mark = [Circle, Star, Triangle, Square][shapes.indexOf(name)];
  return Mark ? (
    <Mark className={'we-symbol we-' + name} fill="currentColor" />
  ) : (
    <Picture name={name === 'tree-small' ? 'tree-big' : name} />
  );
}
function Guide({ q, parts }: { q: Question; parts: number[] }) {
  if (q.mode === 'compass')
    return (
      <div className="we-guide">
        <b>
          <ArrowUp />
          {t('north')}
        </b>
        {q.ask.slice(1).map((k, i) => {
          const Arrow = [ArrowUp, ArrowRight, ArrowDown, ArrowLeft][
            directions.indexOf(k.split('.')[1])
          ];
          return (
            <span key={i} aria-label={t(k)} data-used={i < parts.length}>
              <Arrow />
            </span>
          );
        })}
      </div>
    );
  if (q.mode === 'detour')
    return (
      <div className="we-guide">
        <b aria-label={t('direction.north')}>
          <ArrowUp />
          {t('north')}
        </b>
        <Picture name="gate" />
      </div>
    );
  if (!q.clues.length) return null;
  return (
    <div className="we-guide">
      {q.clues.map((n) => (
        <span key={n} role="img" aria-label={t('place.' + n)}>
          <Tile name={n} />
        </span>
      ))}
      {q.legend.length > 0 && (
        <div className="we-key" role="group" aria-label={t('keyTitle')}>
          {q.legend.map((n, i) => (
            <span
              key={n}
              role="img"
              aria-label={t('place.' + n) + ' ' + t('place.' + shapes[i])}
            >
              <Tile name={n} />
              <Tile name={shapes[i]} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
export function Board({
  q,
  parts,
  choose,
}: {
  q: Question;
  parts: number[];
  choose?: (n: number) => void;
}) {
  const drag = useRef(-1);
  const route = walking(q.mode),
    current = route ? last(q, parts) : -1;
  return (
    <>
      <Guide q={q} parts={parts} />
      {route && (
        <span className="sr-only" aria-live="polite">
          {t('place.rabbit')} {locationName(current)}
        </span>
      )}
      <div
        className="we-grid"
        data-route={route}
        data-wide={q.mode === 'above'}
        onKeyDown={(e) => {
          if (!route || !choose) return;
          const dir = [
            'ArrowUp',
            'ArrowRight',
            'ArrowDown',
            'ArrowLeft',
          ].indexOf(e.key);
          if (dir < 0) return;
          e.preventDefault();
          choose(current + offsets[dir]);
        }}
        onPointerDown={(e) => {
          if (!route || !choose || !e.isPrimary || e.button !== 0) return;
          const cell = (e.target as HTMLElement).closest<HTMLElement>(
            '[data-cell]',
          );
          if (!cell) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = Number(cell.dataset.cell);
          if (drag.current !== current) choose(drag.current);
        }}
        onPointerMove={(e) => {
          if (
            !choose ||
            !e.currentTarget.hasPointerCapture(e.pointerId) ||
            drag.current === -1
          )
            return;
          const cell = document
            .elementFromPoint(e.clientX, e.clientY)
            ?.closest<HTMLElement>('[data-cell]');
          if (
            cell &&
            e.currentTarget.contains(cell) &&
            drag.current !== Number(cell.dataset.cell)
          ) {
            drag.current = Number(cell.dataset.cell);
            choose(drag.current);
          }
        }}
        onLostPointerCapture={() => {
          drag.current = -1;
        }}
      >
        {route && parts.length > 0 && (
          <svg className="we-path" viewBox="0 0 300 300" aria-hidden="true">
            <polyline
              points={[q.start, ...parts]
                .map((v) =>
                  [50 + 100 * (v % 3), 50 + 100 * Math.floor(v / 3)].join(','),
                )
                .join(' ')}
            />
          </svg>
        )}
        {q.tiles.map((name, i) => {
          const pinned = !route && parts.includes(i);
          const label = name
            ? t('place.' + name.replace('-above', ''))
            : t('empty');
          const fixed = !!name && (q.mode === 'side' || q.mode === 'between');
          return (
            <button
              type="button"
              key={i}
              data-early={'cell-' + i}
              data-cell={i}
              disabled={!choose || fixed}
              aria-pressed={route ? undefined : pinned}
              aria-label={[
                locationName(i),
                label,
                i === q.closed ? t('blocked') : '',
                current === i ? t('place.rabbit') : '',
                pinned ? t('pin') : '',
              ]
                .join(' ')
                .trim()}
              onClick={(e) => {
                if (!route || e.detail === 0) choose?.(i);
              }}
            >
              {name && <Tile name={name} />}
              {i === q.closed && <X className="we-block" />}
              {i === q.start && <Flag className="we-start" />}
              {i === current && <Picture name="rabbit" className="we-rabbit" />}
              {pinned && <MapPin className="we-pin" />}
            </button>
          );
        })}
      </div>
    </>
  );
}
