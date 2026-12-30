import { useLayoutEffect, useRef } from 'react';
import { Flag, RotateCw } from 'lucide-react';
import { Picture } from '../kit/early/Picture';
import { TopicBoard } from './TopicBoard';
import { slot } from './slot';
import { arrow, distance, samples, animals, say, type Motion, type Scene } from './questions';

export interface Props {
  scene: Scene;
  parts: number[];
  turned: number[];
  flags: number[];
  show: boolean;
  choose?: (row: number, value: number) => void;
  turn?: (i: number) => void;
  mark?: (i: number) => void;
}
const symbols = {
  push: ['←', '→'],
  iron: ['●', '←'],
  poles: ['→←', '←→'],
  time: ['↑', '↓', '='],
  force: ['↑', '↓', '='],
  path: [],
};
function options(p: Props, row: number) {
  const { scene: s, parts, choose } = p;
  return (
    <div className="gs-options">
      {s.choices.map((name, i) => (
        <button
          type="button"
          data-early={slot(row, i)}
          key={name}
          aria-label={say('choice.' + name)}
          aria-pressed={parts[row] === i}
          disabled={!choose}
          onClick={() => choose?.(row, i)}
        >
          <b aria-hidden>{symbols[s.mode as Motion][i]}</b>
          <small>{say('choice.' + name)}</small>
        </button>
      ))}
    </div>
  );
}
function Bar({ reverse }: { reverse: boolean }) {
  return (
    <span className="gs-bar">
      {(reverse ? ['S', 'N'] : ['N', 'S']).map((pole) => (
        <b data-pole={pole} key={pole}>
          {pole}
        </b>
      ))}
    </span>
  );
}
function PairRow(p: Props & { i: number }) {
  const { i, scene: s, turned, show, turn } = p;
  const n = s.values[i],
    flipped = turned.includes(i);
  return (
    <div className="gs-line">
      {s.mode === 'push' ? (
        <div className="gs-toys" data-right={!!n}>
          <Picture name={animals[s.seed % 3]} />
          <span
            className="gs-toy"
            style={{
              transform: show ? 'translateX(' + (s.target[i] ? 24 : -24) + 'px)' : 'none',
            }}
          >
            <Picture name={i ? s.toy : 'box'} />
          </span>
        </div>
      ) : s.mode === 'iron' ? (
        <div className="gs-sample">
          <Picture name="magnet" />
          <span
            className="gs-toy"
            style={{
              transform: show && s.target[i] ? 'translateX(-65%)' : 'none',
            }}
          >
            <Picture name={samples[n]} />
          </span>
          <small>{say('word.' + samples[n])}</small>
        </div>
      ) : (
        <div className="gs-pair" data-end={show ? s.target[i] : undefined}>
          <Bar reverse={!!(n >> 1)} />
          <button
            type="button"
            className="gs-flip"
            aria-label={say('aria.turn')}
            aria-pressed={flipped}
            disabled={!turn || flipped}
            onClick={() => turn?.(i)}
          >
            <Bar reverse={!!(n % 2) !== flipped} />
            {!flipped && <RotateCw size={19} />}
          </button>
        </div>
      )}
      {options({ ...p, choose: s.mode === 'poles' && !flipped ? undefined : p.choose }, i)}
    </div>
  );
}
function Cart({
  force,
  toy,
  show,
  flag,
  mark,
}: {
  force: number;
  toy: string;
  show: boolean;
  flag: boolean;
  mark?: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const position = (t: number) => 10 + distance(force, t) * 18;
  useLayoutEffect(() => {
    if (!show || !ref.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const frames = Array.from({ length: 51 }, (_, i) => ({
      left: position((i * force) / 50) + '%',
    }));
    const motion = ref.current.animate?.(frames, { duration: force * 440 });
    return () => motion?.cancel();
  }, [show, force]);
  return (
    <button
      type="button"
      className="gs-cart"
      ref={ref}
      disabled={!mark || flag}
      aria-label={say(flag ? 'aria.flag' : 'aria.mark')}
      style={{ left: position(show ? force : 0) + '%' }}
      onClick={mark}
    >
      <Picture name={toy} />
      {flag && <Flag size={22} fill="currentColor" />}
    </button>
  );
}
function Tracks(p: Props) {
  const { scene: s, show, flags, mark } = p;
  const force = s.mode === 'force';
  return (
    <>
      <div className="gs-tracks">
        {s.values.map((n, i) => (
          <div className="gs-track" key={i}>
            {force ? (
              <>
                <div className="gs-power" aria-label={say('aria.strength', { n })}>
                  <i style={{ width: (n - 1) * 28 + '%' }} />
                </div>
                <Cart
                  force={n}
                  toy={s.toy}
                  show={show}
                  flag={flags.includes(i)}
                  mark={mark ? () => mark(i) : undefined}
                />
              </>
            ) : (
              <>
                <div className="gs-seconds">
                  {Array.from({ length: n }, (_, j) => (
                    <i key={j} />
                  ))}
                  <b>{say('seconds', { n })}</b>
                </div>
                <span
                  className="gs-racer"
                  style={{
                    left: show ? '86%' : '10%',
                    transitionDuration: show ? n * 260 + 'ms' : '0ms',
                  }}
                >
                  <Picture name={i ? 'bus' : 'car'} />
                </span>
                <Flag className="gs-finish" size={21} />
              </>
            )}
          </div>
        ))}
      </div>
      {options(p, 0)}
    </>
  );
}
function Path({ scene: s, parts, choose }: Props) {
  const start = s.values[0],
    route = [start, ...parts],
    last = route.at(-1)!;
  return (
    <div className="gs-path">
      <div className="gs-directions">
        {s.target.map((v, i) => (
          <b key={i}>{arrow(v - (i ? s.target[i - 1] : start))}</b>
        ))}
      </div>
      <div className="gs-grid">
        {Array.from({ length: 9 }, (_, i) => {
          const near = Math.abs((i % 3) - (last % 3)) + Math.abs(Math.floor(i / 3) - Math.floor(last / 3)) === 1;
          return (
            <button
              type="button"
              key={i}
              data-early={slot(0, i)}
              aria-label={say('aria.square', { n: i + 1 })}
              disabled={!choose || !near || parts.length >= s.target.length || route.includes(i)}
              aria-pressed={route.includes(i)}
              onClick={() => choose?.(0, i)}
            >
              {i === last ? <Picture name={s.toy} /> : route.includes(i) ? arrow(route[route.indexOf(i) + 1] - i) : '·'}
            </button>
          );
        })}
      </div>
    </div>
  );
}
export function Board(p: Props) {
  if (p.scene.sheet) return <TopicBoard {...p} sheet={p.scene.sheet} />;
  return (
    <div className="gs-scene" data-kind={p.scene.mode}>
      {p.scene.mode === 'path' ? (
        <Path {...p} />
      ) : p.scene.mode === 'force' || p.scene.mode === 'time' ? (
        <Tracks {...p} />
      ) : (
        p.scene.values.map((_, i) => <PairRow key={i} {...p} i={i} />)
      )}
    </div>
  );
}
