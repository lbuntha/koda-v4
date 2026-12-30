import { useState } from 'react';
import { Flag, Link2 } from 'lucide-react';
import { Art, Card } from './Art';
import { pictures, words, type Scene } from './questions';

const first = (item: string) => pictures(item)[0];
function Track({ scene, choice }: { scene: Scene; choice?: string }) {
  const [toy, gap] = pictures(scene.subject);
  const kind = Number(gap.slice(-1)) % 3;
  const vertical = kind === 1;
  const across = kind === 0;
  const selected = choice && first(choice);
  return (
    <div className="ks-track">
      <svg viewBox="0 0 240 120" width="100%" height="100%">
        <path
          d={vertical ? 'M120 0V34M120 86V120' : across ? 'M0 60H94M146 60H240' : 'M0 60H94M120 86V120'}
          stroke="#53699d"
          strokeWidth="16"
        />
        <rect x="94" y="34" width="52" height="52" fill="white" stroke="#8272cf" strokeDasharray="5 3" rx="8" />
        {selected && (
          <path
            d={selected === '@across' ? 'M94 60H146' : selected === '@down' ? 'M120 34V86' : 'M94 60H110Q120 60 120 70V86'}
            stroke="#8457eb"
            fill="none"
            strokeWidth="16"
          />
        )}
      </svg>
      <span
        className="ks-toy"
        data-turn={!!choice && !across && !vertical}
        style={{
          left: vertical ? '50%' : choice ? (across ? '87%' : '50%') : '10%',
          top: vertical ? (choice ? '82%' : '15%') : choice && !across ? '82%' : '50%',
        }}
      >
        <Art name={toy} />
      </span>
      <Flag style={{ left: across ? '92%' : '54%', top: across ? '25%' : '73%' }} />
    </div>
  );
}
function WeatherLine({ marks }: { marks: string[] }) {
  return (
    <div className="ks-chart">
      {[0, 1, 2].map((i) => (
        <span key={i}>{marks[i] ? <Card value={marks[i]} /> : i === marks.length ? '?' : null}</span>
      ))}
    </div>
  );
}
export interface TrialProps {
  scene: Scene;
  choice?: string;
  marks?: string[];
  moveLamp?: (near: boolean) => void;
}

function LightBench({ scene, choice, moveLamp }: TrialProps) {
  const [position, setPosition] = useState(12);
  const lamp = scene.mode === 'lamp';
  const distance = choice ? (first(choice) === '@near' ? 25 : first(choice) === '@far' ? 0 : 12) : position;
  // A neutral shadow stays fixed during a prediction. Reveal the size only after the move.
  const size = choice ? 43 + distance * 2 : 67;
  const object = lamp ? first(scene.subject) : choice ? first(choice) : null;
  const show = lamp || choice === scene.answer;
  return (
    <div className="ks-light">
      <span style={{ left: distance + '%' }}>
        <Art name="lamp-on" />
      </span>
      {lamp && moveLamp && (
        <input
          type="range"
          min={0}
          max={25}
          value={position}
          aria-label={words.moveLamp}
          onChange={(e) => setPosition(Number(e.target.value))}
          onPointerUp={(e) => {
            const n = Number(e.currentTarget.value);
            if (Math.abs(n - 12) > 3) moveLamp(n > 12);
            setPosition(12);
          }}
          onPointerCancel={() => setPosition(12)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              if (position !== 12) moveLamp(position > 12);
              setPosition(12);
            }
          }}
        />
      )}
      <span style={{ left: '45%' }}>{object ? <Art name={object} /> : <span className="ks-empty">?</span>}</span>
      <div className="ks-screen">
        {show && object && (
          <span style={{ width: size + '%' }}>
            <Art name={object} />
          </span>
        )}
      </div>
    </div>
  );
}

export function Trial({ scene, choice, marks = [], moveLamp }: TrialProps) {
  const { mode, subject, answer } = scene;
  const [item, extra, warmth] = pictures(subject);
  const result = first(answer);
  const used = choice ? first(choice) : '';
  const run = !!choice;
  const success = choice === answer;
  const object = <Card value={subject} />;
  switch (mode) {
    case 'chart':
      return <WeatherLine marks={marks} />;
    case 'track':
      return <Track scene={scene} choice={choice} />;
    case 'speed': {
      const lanes = item < extra ? [extra, item] : [item, extra];
      return (
        <div className="ks-lanes">
          {lanes.map((p) => (
            <div key={p}>
              <span style={{ left: p === item ? '80%' : '33%' }}>
                <Art name={p} />
              </span>
            </div>
          ))}
        </div>
      );
    }
    case 'cover':
      return (
        <div className="ks-basket">
          {run && (
            <>
              <span className="ks-rain">
                <Art name="rain" />
              </span>
              <span className="ks-cover">
                <Art name={used} />
              </span>
            </>
          )}
          <span className="ks-cargo">
            <Art name={item} />
          </span>
          <Art name="basket" />
          {run && !success && (
            <span className="ks-leak">
              <Art name="water" />
              <Art name="water" />
            </span>
          )}
        </div>
      );
    case 'float':
      return (
        <div className="ks-tank">
          <span style={{ top: !run ? '1%' : result === '@sink' ? '62%' : '28%' }}>{object}</span>
        </div>
      );
    case 'melt':
      return (
        <div className="ks-row">
          <Art name={extra} />
          {warmth && <Art name={warmth} />}
          <span className={run && result === '@puddle' ? 'ks-melt' : 'ks-cube'}>
            <Art name="ice" />
            <i />
          </span>
        </div>
      );
    case 'bend':
      return run && result === '@bend' ? (
        <div className="ks-fold">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} style={{ transform: 'translateY(' + Math.abs(i - 2) * 7 + 'px) rotate(' + (i - 2) * 18 + 'deg)' }}>
              <span style={{ left: -100 * i + '%' }}>{object}</span>
            </span>
          ))}
        </div>
      ) : (
        object
      );
    case 'absorb':
      return (
        <div className="ks-sample">
          {object}
          {run && (
            <span className={result === '@soak' ? 'ks-soaked' : 'ks-bead'}>
              <Art name="water" />
            </span>
          )}
        </div>
      );
    case 'road':
    case 'force': {
      const far = ['@strong', '@smooth'].includes(used);
      return (
        <div className="ks-lanes">
          <div data-road={used}>
            <span style={{ left: run ? (far ? '80%' : '33%') : '0%' }}>{object}</span>
          </div>
        </div>
      );
    }
    case 'magnetic':
      return (
        <div className="ks-magnet">
          <Art name="magnet" />
          <span style={{ left: run && result === '@attract' ? '28%' : '70%' }}>{object}</span>
        </div>
      );
    case 'poles':
      return <span className={run ? (result === '@apart' ? 'ks-repel' : 'ks-attract') : ''}>{object}</span>;
    case 'shadow':
    case 'lamp':
      return <LightBench scene={scene} choice={choice} moveLamp={moveLamp} />;
    case 'through': {
      const toy = ['bus', 'ball', 'duck', 'van'].find((t) => scene.prompt.includes(t)) ?? 'car';
      return (
        <div className="ks-row">
          {object}
          <span className="ks-window">
            <Art name={toy} />
            {run && <span style={{ opacity: result === '@visible' ? 0.32 : 1 }}>{object}</span>}
          </span>
        </div>
      );
    }
    case 'vibrate':
      return <span className={run && result === '@shake' ? 'ks-vibrate' : ''}>{object}</span>;
    case 'signal':
      return (
        <div className="ks-row">
          {object}
          {run && (
            <span className={used === 'lamp-on' ? 'ks-flash' : 'ks-vibrate'}>
              <Art name={used} />
            </span>
          )}
        </div>
      );
    case 'plants':
      return (
        <div className="ks-row">
          {run && <Art name={used} />}
          <span className={run && success ? 'ks-grow' : item === 'seedling' ? 'ks-droop' : ''}>
            <Art name={(!run || !success) && item.startsWith('flower') ? 'flower-wilted' : item} />
          </span>
        </div>
      );
    case 'drainage':
      return (
        <div className="ks-soil">
          {object}
          {run && (
            <span className={result === '@quick' ? 'ks-fast' : 'ks-slow'}>
              <Art name="water" />
            </span>
          )}
        </div>
      );
    case 'push':
      return <span className={used === '@push' ? 'ks-pushed' : used === '@pull' ? 'ks-pulled' : ''}>{object}</span>;
    case 'builders':
      if (result === 'nest' || result === 'bird') {
        return (
          <div className="ks-nest-tree">
            <Art name="tree-big" />
            {run && (
              <span className="ks-grow">
                <Art name="bird" />
                <Art name="nest" />
              </span>
            )}
          </div>
        );
      }
      return (
        <div className="ks-row">
          {object}
          {run && (
            <span className="ks-grow">
              <Card value={answer} />
            </span>
          )}
        </div>
      );
    case 'shade': {
      const sun = Number(extra.slice(-1));
      const offset = ['@left', '@middle', '@right'].indexOf(used);
      return (
        <div className="ks-yard">
          <span className="ks-sun" style={{ left: 10 + sun * 40 + '%' }}>
            <Art name="sun" />
          </span>
          {run && (
            <>
              <i style={{ left: 30 + offset * 20 + '%' }} />
              <b style={{ left: 50 + (offset - sun) * 40 + '%' }} />
            </>
          )}
          <span className="ks-friend">
            <Art name={item} />
          </span>
        </div>
      );
    }
    default:
      return (
        <div className="ks-row">
          {object}
          {run && (
            <>
              <Link2 />
              <Card value={choice} />
            </>
          )}
        </div>
      );
  }
}
