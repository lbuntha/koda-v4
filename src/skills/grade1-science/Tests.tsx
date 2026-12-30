import type { CSSProperties, ReactNode } from 'react';
import { Check, X, Flag } from 'lucide-react';
import { Picture } from '../kit/early/Picture';
import { codes, piece, sky, toys } from './explore';
import { say, type Scene } from './questions';

interface TestProps {
  scene: Scene;
  /** The test has run, or the answer is in. */
  show: boolean;
  parts: number[];
}
const P = ({ name, size, style }: { name: string; size: number; style?: CSSProperties }) => (
  <Picture name={name} style={{ width: size, height: size, ...style }} />
);
/** The same picture `n` times. */
const Many = ({ name, n, size }: { name: string; n: number; size: number }) => (
  <>
    {Array.from({ length: n }, (_, i) => (
      <P key={i} name={name} size={size} />
    ))}
  </>
);
/** Two tests of one kind, side by side or one above the other. */
const Two = ({ stack, children }: { stack?: boolean; children: (i: number) => ReactNode }) => (
  <div className="gx-two" data-stack={stack}>
    {[0, 1].map((i) => (
      <div key={i}>{children(i)}</div>
    ))}
  </div>
);

/* ---------- small drawings ---------- */

/** 0 new, 2 half and growing, 4 full, 6 half and shrinking. */
export function Moon({ phase }: { phase: number }) {
  const k = Math.cos((phase * Math.PI) / 4);
  const lit = `M0,-20A20,20 0 0 1 0,20A${Math.abs(k) * 20 || 0.01},20 0 0 ${k > 0 ? 0 : 1} 0,-20`;
  return (
    <svg className="gx-moon" viewBox="-23 -23 46 46" aria-hidden>
      <circle r="21" fill="#26305c" stroke="#8791bd" />
      {phase > 0 && <path d={lit} fill="#f2f5ff" transform={phase > 4 ? 'scale(-1,1)' : undefined} />}
    </svg>
  );
}
const arc = [
  [11, 36],
  [25, 20],
  [40, 12],
  [55, 20],
  [69, 36],
];
const skies: Record<string, [string, string]> = {
  morning: ['#ffd3dc', '#c5e4ff'],
  noon: ['#8fcbff', '#d3ecff'],
  evening: ['#ee9a8c', '#c9b3e8'],
  night: ['#18214d', '#33407a'],
};
/** A small sky: `sun-0` to `sun-4` from east to west, or `sky-morning` to `sky-night`. */
export function MiniSky({ name }: { name: string }) {
  const [kind, at] = name.split('-');
  const night = at === 'night';
  const [top, low] = kind === 'sky' ? skies[at] : ['#a8d8ff', '#e3f3ff'];
  const [x, y] =
    kind === 'sun' ? arc[Number(at)] : { morning: arc[0], noon: arc[2], evening: arc[4], night: [56, 16] }[at]!;
  return (
    <svg className="gx-sky" viewBox="0 0 80 54" aria-hidden>
      <rect width="80" height="27" fill={top} />
      <rect y="27" width="80" height="27" fill={low} />
      {kind === 'sun' && <path d="M11,36Q40,-12 69,36" fill="none" stroke="#6f8fc4" strokeDasharray="2 4" />}
      <circle cx={x} cy={y} r="8" fill={night ? '#eef1ff' : '#f2703d'} />
      {night &&
        [14, 28, 40, 70].map((sx, i) => <circle key={sx} cx={sx} cy={10 + ((i * 11) % 24)} r="1.6" fill="#fff" />)}
      <path d="M0,43Q40,36 80,43V54H0Z" fill={night ? '#25503f' : '#58b26a'} />
    </svg>
  );
}
const rails: Record<string, string> = {
  h: 'M0,30H60',
  v: 'M30,0V60',
  ne: 'M30,0Q30,30 60,30',
  nw: 'M30,0Q30,30 0,30',
  se: 'M30,60Q30,30 60,30',
  sw: 'M30,60Q30,30 0,30',
};
/** One piece of track. */
export const Piece = ({ kind }: { kind: string }) => (
  <svg className="gx-piece" viewBox="0 0 60 60" aria-hidden>
    <path d={rails[kind]} fill="none" stroke="#43538a" strokeWidth="24" />
    <path d={rails[kind]} fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="7 6" />
  </svg>
);
const Flashes = ({ code }: { code: number[] }) => (
  <span className="gx-code">
    {code.map((long, i) => (
      <i className="gx-flash" key={i} data-long={!!long} />
    ))}
  </span>
);
/** A thermometer lying down: farther along is hotter. */
function Thermometer({ value, low = 0, high = 50 }: { value: number; low?: number; high?: number }) {
  const x = (n: number) => 22 + ((n - low) / (high - low)) * 168;
  const marks = Array.from({ length: (high - low) / 10 + 1 }, (_, i) => low + i * 10);
  return (
    <svg className="gx-thermometer" viewBox="0 0 206 44" role="img" aria-label={value + '°'}>
      <rect x="8" y="7" width="190" height="14" rx="7" fill="#fff" stroke="#7889b0" strokeWidth="1.5" />
      <path d={`M14,14H${x(value)}`} stroke="#cf2b49" strokeWidth="8" strokeLinecap="round" />
      <circle cx="13" cy="14" r="10" fill="#cf2b49" />
      {marks.map((n) => (
        <g key={n}>
          <path
            d={`M${x(n)},21V27`}
            stroke={n === 0 && low < 0 ? '#1c56b8' : '#4b5a84'}
            strokeWidth={n === 0 && low < 0 ? 4 : 1.5}
          />
          <text x={x(n)} y="40" textAnchor="middle" fontSize="12" fill="#26325c">
            {n}
          </text>
        </g>
      ))}
    </svg>
  );
}
/** Dots of water: `left` of ten are still there. */
const Drops = ({ left }: { left: number }) => (
  <span className="gx-drops">
    {Array.from({ length: 10 }, (_, i) => (
      <i key={i} data-gone={i >= left} />
    ))}
  </span>
);
const Blocks = ({ n, kind }: { n: number; kind?: string }) => (
  <span className="gx-blocks" data-kind={kind}>
    {Array.from({ length: n }, (_, i) => (
      <i key={i} />
    ))}
  </span>
);
/** A thing in the sun. 0 and 3 are a low sun, 0 and 1 a sun in the east. */
function Standing({ sun, art, shadow, light }: { sun: number; art: string; shadow: boolean; light: boolean }) {
  const [x] = arc[[0, 1, 3, 4][sun]];
  const side = sun < 2 ? 1 : -1;
  const long = sun === 0 || sun === 3;
  return (
    <div className="gx-standing">
      <svg viewBox="0 0 80 54" aria-hidden>
        <path d="M0,41H80V54H0Z" fill="#79c487" />
        <ellipse
          className="gx-fade"
          cx={40 + side * (long ? 17 : 8)}
          cy="45"
          rx={long ? 18 : 8}
          ry="2.6"
          fill="#24423a"
          opacity={shadow ? 0.7 : 0}
        />
        <circle className="gx-fade" cx={x} cy={long ? 30 : 11} r="6.5" fill="#f2703d" opacity={light ? 1 : 0} />
      </svg>
      <P name={art} size={62} />
    </div>
  );
}

/* ---------- tests ---------- */

/** The lamp and toy, before and after the move. The shadow is worked out from where they stand. */
function ShadowSize({ move, art, show }: { move: number; art: string; show: boolean }) {
  const lamp = show ? [32, 20, 20, 4, 20][move] : 20;
  const toy = show ? [48, 64, 48, 48, 36][move] : 48;
  const wall = 92;
  const size = (19 * (wall - lamp)) / (toy - lamp);
  return (
    <div className="gx-shadow">
      <svg viewBox="0 0 100 146" preserveAspectRatio="none" aria-hidden>
        <path d={`M${lamp},75L90,${75 - size / 2}V${75 + size / 2}Z`} fill="#fff" opacity=".75" />
      </svg>
      <span style={{ left: lamp + '%' }}>
        <P name="lamp-on" size={44} />
      </span>
      <span style={{ left: toy + '%' }}>
        <P
          name={art}
          size={42}
          style={{
            filter: show && move === 2 ? 'hue-rotate(150deg)' : undefined,
          }}
        />
      </span>
      <i>
        <P
          name={art}
          size={48}
          style={{
            filter: 'brightness(0) opacity(.75)',
            transform: `scale(${size / 48})`,
          }}
        />
      </i>
    </div>
  );
}
function Track({ scene: s, parts, show }: TestProps) {
  const route = s.values;
  return (
    <div className="gx-track">
      {Array.from({ length: 9 }, (_, cell) => {
        const at = route.indexOf(cell);
        if (at < 0) return <span key={cell} />;
        const row = at === 1 ? 0 : at === 3 ? 1 : -1;
        const chosen = row >= 0 ? s.sheet!.cards![row][parts[row]] : undefined;
        return (
          <span key={cell} data-on={row < 0} data-gap={row >= 0}>
            {at === 2 && <Piece kind={piece(route, 2)} />}
            {row >= 0 && (chosen ? <Piece kind={chosen.slice(6)} /> : <b>{row + 1}</b>)}
            {at === (show ? 4 : 0) && <P name="car" size={46} />}
            {at === 4 && !show && <Flag size={26} />}
          </span>
        );
      })}
    </div>
  );
}
const calm = [
  ['sun', 'sun', 'moon'],
  [29, 31, 26],
] as const;
const alarms: Record<string, [string, string]> = {
  'news-storm': ['storm', '26°'],
  'news-hot': ['sun', '41°'],
  'news-flood': ['rain', '25°'],
  'news-cold': ['snow', '2°'],
};
/** The live picture above the answers, for the topics that have one. */
export function Figure({ scene: s, show, parts }: TestProps) {
  const v = s.values;
  const art = s.sheet!.art ?? [];
  switch (s.mode) {
    case 'rough':
      return (
        <Two stack>
          {(i) => (
            <div className="gx-lens">
              <span>
                <P name={art[i]} size={50} />
                <small>{say('word.' + art[i])}</small>
              </span>
              <svg viewBox="0 0 150 46" aria-hidden>
                <path
                  d={'M0,46V24' + Array.from({ length: 10 }, () => `q3.75,${-v[i] * 9} 7.5,0t7.5,0`).join('') + 'V46Z'}
                  fill="#7a89c2"
                />
              </svg>
            </div>
          )}
        </Two>
      );
    case 'balance': {
      const lean = show ? Math.sign(v[1] - v[0]) * Math.min(13, 5 + Math.abs(v[1] - v[0])) : 0;
      return (
        <div className="gx-balance">
          <div style={{ transform: `rotate(${lean}deg)` }}>
            {art.map((name, i) => (
              <span key={i} style={{ transform: `rotate(${-lean}deg)` }}>
                <P name={name} size={66} />
                <i />
              </span>
            ))}
          </div>
          <b />
        </div>
      );
    }
    case 'soak':
      return (
        <Two>
          {(i) => (
            <>
              <P name={art[i]} size={64} />
              <small>{say('word.' + art[i])}</small>
              <Drops left={show ? 10 - v[i] : 10} />
            </>
          )}
        </Two>
      );
    case 'drain':
      return (
        <Two>
          {(i) => (
            <>
              <P name={art[i]} size={58} />
              <small>{say('word.' + art[i])}</small>
              <div className="gx-jar">
                <i style={{ height: show ? v[i] * 21 + '%' : 0 }} />
              </div>
            </>
          )}
        </Two>
      );
    case 'pour':
      return (
        <Two>
          {(i) => (
            <>
              <span className="gx-fade" style={{ opacity: show ? 0.25 : 1 }}>
                <P name="cup" size={42} />
              </span>
              <div className="gx-glass" style={{ width: v[i] * 32 + 6 }}>
                <i style={{ height: show ? 90 / v[i] + '%' : 0 }} />
              </div>
            </>
          )}
        </Two>
      );
    case 'thermo':
      return <Two stack>{(i) => <Thermometer value={v[i]} />}</Two>;
    case 'melt':
      return (
        <Two>
          {(i) => (
            <>
              <P name={!show ? 'ice' : v[i] > v[1 - i] ? 'puddle' : 'ice-half'} size={72} />
              <Thermometer value={v[i]} />
            </>
          )}
        </Two>
      );
    case 'shadowSize':
      return <ShadowSize move={v[0]} art={art[0]} show={show} />;
    case 'shadowSide':
      return <Standing sun={v[0]} art={art[0]} shadow={show} light />;
    case 'findsun':
      return <Standing sun={v[0]} art={art[0]} shadow light={show} />;
    case 'rice':
      return (
        <Two>
          {(i) => (
            <div className="gx-rice" data-show={show} style={{ '--jump': -v[i] * 14 + 'px' } as CSSProperties}>
              <span>
                {Array.from({ length: 7 }, (_, n) => (
                  <i key={n} />
                ))}
              </span>
              <P name="drum" size={78} />
              <b>
                <i style={{ width: v[i] * 30 + '%' }} />
              </b>
            </div>
          )}
        </Two>
      );
    case 'copy':
      return (
        <div className="gx-message">
          <P name="lamp-on" size={52} />
          <Flashes code={v} />
        </div>
      );
    case 'send':
      return (
        <div className="gx-book">
          <p>
            <P name={messages[s.sheet!.heads![0]]} size={44} />
            <b>{say('word.' + s.sheet!.heads![0])}</b>
          </p>
          <div>
            {art.map((name) => (
              <span key={name}>
                <P name={messages[name]} size={34} />
                <Flashes code={codes[name]} />
              </span>
            ))}
          </div>
        </div>
      );
    case 'roots':
      return (
        <Two>
          {(i) => (
            <div className="gx-ground">
              <P name="plant-flower" size={52} />
              <svg viewBox="0 0 100 92" aria-hidden>
                <rect width="100" height="92" fill="#9a6a4b" />
                <rect y={v[2] * 15 - 4} width="100" height="92" fill="#4ba3e3" />
                <path
                  d={`M50,0V${v[i] * 15}M50,4Q34,${v[i] * 6} 32,${v[i] * 13}M50,4Q66,${v[i] * 6} 68,${v[i] * 13}`}
                  fill="none"
                  stroke="#fff3e6"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          )}
        </Two>
      );
    case 'grow':
      return (
        <Two>
          {(i) => (
            <>
              <span className="gx-suns">
                {v[i] ? <Many name="sun" n={v[i]} size={30} /> : <P name="moon" size={30} />}
              </span>
              <P
                name={show ? ['flower-wilted', 'seedling', 'plant-young', 'plant-flower'][v[i]] : 'seedling'}
                size={76}
              />
              <P name="water" size={26} />
            </>
          )}
        </Two>
      );
    case 'look':
      return (
        <div className="gx-window" data-sky={sky[v[0]]}>
          <P name={sky[v[0]]} size={76} />
          <P name={['tree-big', 'home-stilts', 'palm'][v[2]]} size={74} />
          <span className="gx-flag" data-wind={!!v[1]}>
            <i />
          </span>
        </div>
      );
    case 'record':
      return (
        <div className="gx-days">
          {v.map((day, i) => (
            <span key={i} data-sky={sky[day]}>
              <P name={['sun', 'cloud', 'rain'][day]} size={38} />
              <P name={['hat', 'kite', 'umbrella'][day]} size={34} />
              <b>{i + 1}</b>
            </span>
          ))}
        </div>
      );
    case 'week':
      return <Week days={v} />;
    case 'wet':
      return <Two stack>{(i) => <Week days={v.slice(i * 5, i * 5 + 5)} />}</Two>;
    case 'news':
      return (
        <div className="gx-days">
          {['morning', 'afternoon', 'night'].map((time, i) => {
            const now = i === v[0] ? alarms[art[0]] : null;
            return (
              <span key={time} data-sky={i === 2 ? 'night' : (now?.[0] ?? 'sun')}>
                <P name={now?.[0] ?? calm[0][i]} size={50} />
                <b>{now?.[1] ?? calm[1][i] + '°'}</b>
                <small>{say('word.' + time)}</small>
              </span>
            );
          })}
        </div>
      );
    case 'moon':
      return (
        <div className="gx-nights">
          {v.slice(0, 4).map((phase, i) => (
            <span key={i}>{i === v[4] && !show ? <b>?</b> : <Moon phase={phase} />}</span>
          ))}
        </div>
      );
    case 'nextsky':
      return (
        <div className="gx-nights">
          {s.sheet!.heads!.map((name, i) => (
            <span key={i}>
              <MiniSky name={name} />
            </span>
          ))}
          <span>
            <b>?</b>
          </span>
        </div>
      );
    case 'longer':
      return (
        <Two stack>
          {(i) => {
            const [up, down] = v.slice(i * 2, i * 2 + 2);
            return (
              <svg className="gx-daylight" viewBox="0 0 240 46" role="img" aria-label={`${up}:00 – ${down}:00`}>
                <rect width="240" height="26" rx="6" fill="#28336a" />
                <rect x={up * 10} width={(down - up) * 10} height="26" fill="#bfe2ff" />
                <circle cx={(up + down) * 5} cy="13" r="8" fill="#f2703d" />
                {[up, down].map((h) => (
                  <text key={h} x={h * 10} y="42" textAnchor="middle" fontSize="14" fill="#26325c">
                    {h}:00
                  </text>
                ))}
              </svg>
            );
          }}
        </Two>
      );
    case 'goal':
      return (
        <div className="gx-designs">
          <p>
            {say('limit', { n: v[0] })} <Blocks n={v[0]} />
          </p>
          <div>
            {[0, 1, 2].map((i) => (
              <span key={i}>
                <b>{'ABC'[i]}</b>
                <Blocks n={v[1 + i * 2]} kind="tower" />
                <em data-pass={!!v[2 + i * 2]}>{v[2 + i * 2] ? <Check size={22} /> : <X size={22} />}</em>
              </span>
            ))}
          </div>
        </div>
      );
    case 'track':
      return <Track scene={s} show={show} parts={parts} />;
    case 'ramp':
      return (
        <Two stack>
          {(i) => (
            <div className="gx-ramp">
              <svg viewBox="0 0 240 62" preserveAspectRatio="none" aria-hidden>
                <path d={`M0,${56 - v[i] * 10}L60,56H0Z`} fill="#6d7fc0" />
                <path d="M0,56H240V62H0Z" fill="#9db2cf" />
              </svg>
              <span
                style={{
                  left: show ? 28 + v[i] * 15 + '%' : '6%',
                  bottom: show ? 6 : 6 + v[i] * 11,
                }}
              >
                <P name="car" size={42} />
              </span>
            </div>
          )}
        </Two>
      );
    case 'cooler':
      return (
        <Two>
          {(i) => (
            <>
              <P name="sun" size={34} />
              <span className="gx-cover">
                {v[i] ? <P name={['net', 'cloth', 'plank'][v[i] - 1]} size={52} /> : null}
              </span>
              <P name="plant-young" size={52} />
              <Thermometer value={show ? 44 - v[i] * 6 : 25} />
            </>
          )}
        </Two>
      );
    case 'drop':
      return (
        <Two>
          {(i) => (
            <div className="gx-drop" data-show={show}>
              <span style={{ boxShadow: rings(v[i]) }}>
                <P name="egg" size={44} />
                {show && (
                  <svg viewBox="0 0 44 44" aria-hidden>
                    {Array.from({ length: 4 - v[i] }, (_, n) => (
                      <path
                        key={n}
                        d={`M${10 + n * 8},${12 + (n % 2) * 8}l4,5l-4,4l4,6`}
                        fill="none"
                        stroke="#3b2a4d"
                        strokeWidth="2"
                      />
                    ))}
                  </svg>
                )}
              </span>
            </div>
          )}
        </Two>
      );
    case 'retest':
      return (
        <div className="gx-tests">
          <Trial test={v.slice(0, 3)} name={say('firstTest')} />
          {[0, 1, 2].map((i) => (
            <Trial key={i} test={v.slice(3 + i * 3, 6 + i * 3)} name={'ABC'[i]} />
          ))}
        </div>
      );
    default:
      return null;
  }
}
const messages: Record<string, string> = {
  'msg-come': 'hand',
  'msg-stop': 'circle-red',
  'msg-help': 'umbrella',
  'msg-play': 'ball',
  'msg-home': 'home-stilts',
};
const rings = (n: number) =>
  Array.from({ length: n }, (_, i) => `0 0 0 ${(i + 1) * 5}px ${i % 2 ? '#b9a4ef' : '#8f74dc'}`).join(',') || 'none';
const Week = ({ days }: { days: number[] }) => (
  <div className="gx-days" data-small>
    {days.map((day, i) => (
      <span key={i} data-sky={sky[day]}>
        <P name={sky[day]} size={40} />
        <b>{i + 1}</b>
      </span>
    ))}
  </div>
);
/** One drop test: how high, what falls, and how many layers it wears. */
const Trial = ({ test: [high, toy, layers], name }: { test: number[]; name: string }) => (
  <div>
    <b>{name}</b>
    <span style={{ marginBottom: high * 24 - 14 }}>
      <i style={{ boxShadow: rings(layers) }}>
        <P name={toys[toy]} size={26} />
      </i>
    </span>
    <em style={{ height: high * 24 }} />
  </div>
);

/** The live picture at the start of a row, where each row is a test. */
export function RowTest({ scene: s, row, show }: { scene: Scene; row: number; show: boolean }): ReactNode {
  const v = s.values[row];
  const head = s.sheet!.heads?.[row];
  switch (s.mode) {
    case 'freeze':
      return (
        <div className="gx-freeze">
          <Thermometer value={v} low={-20} high={30} />
          <P name={show && v < 0 ? 'ice' : 'cup-glass'} size={50} />
        </div>
      );
    case 'dark':
      return (
        <div className="gx-dark" data-light={v}>
          {v ? <Many name="lamp-on" n={v} size={32} /> : <P name="lamp" size={32} />}
          <span>
            {show ? (
              <P name={['duck', 'ball'][row]} size={50} style={{ filter: `brightness(${[0, 0.45, 1][v]})` }} />
            ) : (
              <b>?</b>
            )}
          </span>
        </div>
      );
    case 'through':
      return (
        <div className="gx-through">
          <P name="torch" size={40} />
          <P name={head!} size={48} />
          <i style={{ opacity: show ? [1, 0.45, 0][s.target[row]] : 0 }} />
        </div>
      );
    case 'family':
      return (
        <div className="gx-family">
          <P name={s.sheet!.art![row * 2]} size={66} />
          <P name={s.sheet!.art![row * 2 + 1]} size={50} />
        </div>
      );
    default:
      return null;
  }
}
