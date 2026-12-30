import { useRef } from 'react';
import { ArrowRight, Flag, Volume2, Minus, Plus, Check } from 'lucide-react';
import { Picture } from '../kit/early/Picture';
import { cells, locationName, offsets } from './questions';
import { type Task, art, board, bridge, current, rows, say, water } from './activities';
import earth from './earth.jpg';
interface Props {
  q: Task;
  parts: string[];
  choose?: (k: string) => void;
  speak?: (lines: string[]) => void;
  paper?: boolean;
}
function Token({ id }: { id: string }) {
  return (
    <span className="wx-token">
      {art[id] ? (
        <span role="img" aria-label={say(id)}>
          <Picture name={art[id]} />
        </span>
      ) : (
        say(id)
      )}
    </span>
  );
}
function Trail({ q, parts, choose }: Props) {
  const drag = useRef('');
  const at = current(q, parts);
  return (
    <div
      className="we-grid wx-trail"
      data-route={q.route}
      onKeyDown={(e) => {
        const index = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key);
        if (q.route && index >= 0) {
          e.preventDefault();
          choose?.(String(at + offsets[index]));
        }
      }}
      onPointerDown={(e) => {
        if (!choose || !q.route || !e.isPrimary || e.button !== 0) return;
        const key = (e.target as Element).closest('button')?.dataset.key;
        if (!key) return;
        drag.current = key;
        e.currentTarget.setPointerCapture(e.pointerId);
        if (Number(key) !== at) choose(key);
      }}
      onPointerMove={(e) => {
        if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest('button');
        const key = cell?.dataset.key;
        if (cell && e.currentTarget.contains(cell) && key && key !== drag.current) {
          drag.current = key;
          choose?.(key);
        }
      }}
      onLostPointerCapture={() => {
        drag.current = '';
      }}
    >
      {q.route && parts.length > 0 && (
        <svg className="we-path" viewBox="0 0 300 300" aria-hidden>
          <polyline
            points={[q.path[0], ...parts.map(Number)]
              .map((v) => [50 + 100 * (v % 3), 50 + 100 * Math.floor(v / 3)].join(','))
              .join(' ')}
          />
        </svg>
      )}
      {cells.map((n) => {
        const span = bridge(q, n),
          wet = water(q, n),
          goal = q.route && n === q.path.at(-1),
          here = q.route && n === at;
        const label = [
          locationName(n),
          say(span ? 'bridge' : wet ? 'river' : 'land'),
          goal ? say('finish') : '',
          here ? say(q.kind === 'river' ? 'boat' : 'rabbit') : '',
        ].join(' ');
        return (
          <button
            type="button"
            key={n}
            data-key={n}
            data-early={'wx-' + n}
            disabled={!choose}
            aria-label={label}
            aria-pressed={q.route ? undefined : parts.includes(String(n))}
            data-wet={wet}
            onClick={(e) => {
              if (!q.route || e.detail === 0) choose?.(String(n));
            }}
          >
            {span && <span className="wx-bridge" data-vertical={q.kind === 'bridge' && !q.path[1]} />}
            {q.route && n === q.path[0] && <Flag className="we-start" />}
            {goal && <Picture name={q.kind === 'river' ? 'sea' : 'gate'} />}
            {here && <Picture className="we-rabbit" name={q.kind === 'river' ? 'boat' : 'rabbit'} />}
            {!wet && !here && !goal && n % 2 === 0 && q.kind !== 'crossing' && <Picture name="tree-small" />}
          </button>
        );
      })}
    </div>
  );
}
export function ExploreBoard(props: Props) {
  const { q, parts, choose, speak, paper } = props;
  if (board(q)) return <Trail {...props} />;
  const calendar = q.kind === 'calendar',
    amount = Number(parts[0]?.slice(1) ?? 0);
  return (
    <div className={'wx-scene wx-' + q.kind}>
      {['change', 'same'].includes(q.kind) && <small>{say('caption')}</small>}
      {q.kind === 'photo' && <img className="wx-earth" src={earth} alt={say('photo')} />}
      {rows(q).map((row, i) => (
        <div key={i} className="wx-row">
          {!paper && (
            <button
              type="button"
              className="wx-hear"
              aria-label={say('listen') + ' ' + (i + 1)}
              disabled={!speak}
              onClick={() => speak?.(row.map((k) => say(k)))}
            >
              <Volume2 size={18} />
            </button>
          )}
          {row.map((k, j) => (
            <span key={j} className="wx-detail">
              {j > 0 && ['before', 'turn', 'gap', 'guide', 'guideOrder'].includes(q.kind) && i === 0 && (
                <ArrowRight size={16} />
              )}
              <Token id={k} />
            </span>
          ))}
        </div>
      ))}
      {q.amount ? (
        <div className="wx-counter">
          {!paper && (
            <button
              type="button"
              disabled={!choose || amount === 0}
              aria-label={say('less')}
              onClick={() => choose?.('-')}
            >
              <Minus />
            </button>
          )}
          <output aria-live="polite">{parts.length ? say(parts[0]) : '?'}</output>
          {!paper && (
            <button
              type="button"
              disabled={!choose || amount >= 15}
              data-early="wx-plus"
              aria-label={say('add')}
              onClick={() => choose?.('+')}
            >
              <Plus />
            </button>
          )}
        </div>
      ) : (
        <div
          className="wx-options"
          style={{
            gridTemplateColumns:
              'repeat(' + (calendar ? 7 : q.options.length === 4 ? 2 : q.options.length) + ', minmax(0,1fr))',
          }}
        >
          {calendar && (
            <>
              {q.days.map((k) => (
                <small key={k}>{say(k)}</small>
              ))}
              {Array.from({ length: q.offset }, (_, i) => (
                <span key={i} />
              ))}
            </>
          )}
          {q.options.map((k) => {
            const picked = parts.indexOf(k);
            return (
              <button
                key={k}
                type="button"
                data-early={'wx-' + k}
                disabled={!choose}
                aria-pressed={picked !== -1}
                onClick={() => choose?.(k)}
              >
                <Token id={k} />
                {q.prices[k] && <strong>{q.prices[k]}</strong>}
                {picked !== -1 && <b>{q.ordered ? picked + 1 : <Check size={15} />}</b>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
