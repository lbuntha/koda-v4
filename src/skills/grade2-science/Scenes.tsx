import { Picture } from '../kit/early/Picture';
import { BLOCKS, Cup, Tally, TallyCard, type Look } from '../kit/early/Tally';
import { type Question, t } from './round';

/*
 * The numbers of a question, drawn. A child compares suns, drops, bridges and
 * thermometers; the small count beside each is there to check against.
 */

/** How each field of a topic is drawn: a picture per unit, a list with one picture per value, or plain blocks. */
const FIELDS: Record<string, Look[]> = {
  's01-04': ['bird'],
  's01-05': ['sun', 'water', 'clock'],
  's01-06': ['sun', 'water', 'clock'],
  's01-practice': [['paper-circle', 'paper-square', 'paper-triangle', 'paper-rectangle', 'paper'], 'penny', 'cube-blue', BLOCKS],
  's02-06': ['water', BLOCKS],
  's02-practice': ['water', BLOCKS],
  's05-practice': [['rug', 'plank', 'grass', 'sand', 'snow'], 'book', 'box'],
  's07-06': ['flower-wilted', 'leaf'],
  's07-practice': ['sun', 'soil', 'water'],
  's11-06': ['paper-torn'],
  's11-practice': ['coin', 'soil'],
  's12-03': ['water', 'water'],
  's12-practice': ['rain'],
  's13-04': ['coin'],
  's14-practice': [BLOCKS, BLOCKS],
  's15-02': ['cloud', 'cloud'],
  's15-practice': ['heart'],
  's16-05': ['bucket'],
  's16-06': ['bottle-flat', 'girl'],
};
const COLOURS = ['#2f80c9', '#1f9d63', '#d6457f', '#7a55d6', '#c2571c'];

/** A little fish: its spots, stripes, colour and feet are the traits. */
function Creature({ spots, stripes, colour, legs = 0 }: { spots: number; stripes: number; colour: number; legs?: number }) {
  return (
    <svg viewBox="0 0 150 84" className="mx-auto h-24 w-full" aria-hidden>
      {Array.from({ length: legs }, (_, i) => (
        <path key={i} d={'M' + (48 + (i * 44) / Math.max(1, legs - 1)) + ' 60 v16 h8'} stroke="#64748b" strokeWidth="5" strokeLinecap="round" fill="none" />
      ))}
      <path d="M112 40 L144 18 V62 Z" fill={COLOURS[colour]} opacity=".75" />
      <ellipse cx="68" cy="40" rx="54" ry="29" fill={COLOURS[colour]} />
      {Array.from({ length: stripes }, (_, i) => {
        const x = 78 + i * 8;
        const h = 27 * Math.sqrt(1 - ((x - 68) / 54) ** 2);
        return <path key={i} d={'M' + x + ' ' + (40 - h) + ' V' + (40 + h)} stroke="#fff" strokeWidth="3" />;
      })}
      {Array.from({ length: spots }, (_, i) => (
        <circle key={i} cx={42 + (i % 3) * 11} cy={i < 3 ? 32 : 50} r="4.5" fill="#0f172a" opacity=".8" />
      ))}
      <circle cx="26" cy="35" r="6" fill="#fff" />
      <circle cx="25" cy="35" r="3" fill="#0f172a" />
    </svg>
  );
}

/** A paper bridge: folds in the deck, layers of paper, and supports below. */
function Bridge({ folds, layers, supports }: { folds: number; layers: number; supports: number }) {
  const step = 120 / (folds * 2);
  const deck = Array.from({ length: folds * 2 + 1 }, (_, i) => (i ? 'L' : 'M') + (10 + i * step) + ' ' + (i % 2 ? 0 : 12)).join(' ');
  return (
    <svg viewBox="0 0 140 86" className="mx-auto h-20 w-full" aria-hidden>
      {Array.from({ length: supports }, (_, i) => (
        <rect key={i} x={(140 * (i + 1)) / (supports + 1) - 4} y="44" width="8" height="38" rx="2" fill="#4c8199" />
      ))}
      {Array.from({ length: layers }, (_, i) => (
        <path key={i} d={deck} transform={'translate(0 ' + (31 - i * 7) + ')'} stroke="#7a55d6" strokeWidth="3" strokeLinejoin="round" fill="none" />
      ))}
    </svg>
  );
}

function Setups({ q }: { q: Question }) {
  const [head, ...rows] = q.rows;
  const fields = head.slice(1);
  const pairs = rows.map(([name, ...v]) => ({ name, v: v.map(Number) }));
  const looks = FIELDS[q.topic];
  return (
    <div className="grid grid-cols-2 gap-2">
      {pairs.map(({ name, v }, i) => {
        if (looks) return <TallyCard className="sci-cell" key={name} name={name} fields={fields} looks={looks} values={v} />;
        const bridge = q.topic === 's13-05';
        const traits = q.topic === 's06-practice' ? { legs: v[0], spots: v[1], stripes: v[2], colour: i } : { spots: v[0], stripes: v[1], colour: v[2] - 1 };
        return (
          <div className="sci-cell" key={name}>
            <b>{q.topic === 's06-05' ? t(i ? 'young' : 'parent') : name}</b>
            {bridge ? <Bridge folds={v[0]} layers={v[1]} supports={v[2]} /> : <Creature {...traits} />}
            {bridge && (
              <div className="text-xs font-semibold text-muted">
                {fields.map((f, k) => f + ' ' + v[k]).join(' · ')}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** A strip pushed down at its end: the more it gives, the more it bends. */
const Strip = ({ bend }: { bend: number }) => (
  <svg viewBox="0 0 100 84" className="mx-auto h-20 w-full" aria-hidden>
    <rect x="2" y="8" width="16" height="22" rx="3" fill="#4c8199" />
    <path d={'M18 18 Q62 18 92 ' + (18 + bend * 5)} stroke="#7a55d6" strokeWidth="7" strokeLinecap="round" fill="none" />
  </svg>
);
const Wave = ({ beats }: { beats: number }) => (
  <svg viewBox="0 0 100 44" className="mx-auto h-12 w-full" aria-hidden>
    <path
      d={'M2 22 ' + Array.from({ length: beats * 2 }, (_, i) => 'q' + 24 / beats + ' ' + (i % 2 ? 36 : -36) + ' ' + 48 / beats + ' 0').join(' ')}
      stroke="#2f80c9"
      strokeWidth="3"
      fill="none"
    />
  </svg>
);

/** Three things side by side, one amount each (or two to add). */
function Options({ q }: { q: Question }) {
  const rows = q.kind === 'limit' ? q.rows.slice(1) : q.rows;
  const looks = FIELDS[q.topic] ?? [BLOCKS];
  return (
    <div className={'grid gap-2 ' + (rows.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
      {rows.map(([name, ...values]) => {
        const v = values.map(Number);
        const drawing = q.topic === 's02-01' ? <Strip bend={v[0]} /> : q.topic === 's14-05' ? <Wave beats={v[0]} /> : null;
        if (!drawing) return <TallyCard className="sci-cell" key={name} name={name} fields={q.kind === 'limit' ? q.rows[0].slice(1) : v.map(() => '')} looks={looks} values={v} />;
        return (
          <div className="sci-cell" key={name}>
            <b>{name}</b>
            {drawing}
            {v[0]}
          </div>
        );
      })}
    </div>
  );
}

const Thermometer = ({ value }: { value: number }) => (
  <svg viewBox="0 0 60 130" className="mx-auto h-28" aria-hidden>
    <rect x="22" y="4" width="16" height="104" rx="8" fill="#e2e8f0" stroke="#64748b" strokeWidth="2" />
    <rect x="26" y={106 - value * 5} width="8" height={value * 5 + 6} fill="#c94668" />
    <circle cx="30" cy="114" r="12" fill="#c94668" stroke="#64748b" strokeWidth="2" />
    {[0, 5, 10, 15, 20].map((v) => (
      <path key={v} d={'M40 ' + (106 - v * 5) + ' h8'} stroke="currentColor" strokeWidth="2" opacity=".5" />
    ))}
  </svg>
);
function BeforeAfter({ q }: { q: Question }) {
  const [names, values] = q.rows;
  const [from, to] = values.map(Number);
  if (q.topic === 's05-02') {
    const x = (v: number) => 14 + (v * 262) / 20;
    return (
      <div className="relative">
        <svg viewBox="0 0 300 84" className="w-full" aria-hidden>
          <path d="M14 50 H276" stroke="#64748b" strokeWidth="4" />
          <rect x={x(from)} y="45" width={x(to) - x(from)} height="6" fill="#7a55d6" />
          {Array.from({ length: 21 }, (_, v) => (
            <path key={v} d={'M' + x(v) + ' 50 v' + (v % 5 ? 7 : 12)} stroke="currentColor" opacity=".5" strokeWidth="2" />
          ))}
          {[from, to].map((v, i) => (
            <g key={i}>
              <path d={'M' + x(v) + ' 50 V20'} stroke={i ? '#1f9d63' : '#d6457f'} strokeWidth="3" />
              <text x={x(v)} y="80" textAnchor="middle" fontSize="16" fontWeight="700" fill="currentColor">
                {v}
              </text>
            </g>
          ))}
        </svg>
        <Picture name="car" className="absolute -top-1 h-9 w-9 object-contain" style={{ left: 'calc(' + (x(to) / 300) * 100 + '% - 2.4rem)' }} />
      </div>
    );
  }
  return (
    <div className="flex gap-2">
      {names.map((name, i) => (
        <div className="sci-cell" key={name}>
          <b>{name}</b>
          {q.topic === 's03-05' ? (
            <Thermometer value={i ? to : from} />
          ) : q.topic === 's15-03' ? (
            <Tally look="heart" value={i ? to : from} />
          ) : (
            <Cup value={i ? to : from} fill={q.topic === 's11-03' ? '#8a5a3b' : '#38a7e0'} />
          )}
          {values[i]}
        </div>
      ))}
    </div>
  );
}

function Days({ q }: { q: Question }) {
  const [days, values] = q.rows;
  return (
    <div className="grid grid-cols-3 items-end gap-2">
      {days.map((day, i) => (
        <div className="sci-cell" key={day}>
          {q.topic === 's07-05' ? (
            <>
              {values[i]}
              <svg viewBox="0 0 60 130" className="mx-auto h-28" aria-hidden>
                <path d={'M30 112 V' + (108 - Number(values[i]) * 11)} stroke="#1f9d63" strokeWidth="5" />
                <ellipse cx="20" cy={110 - Number(values[i]) * 11} rx="11" ry="6" fill="#37b06f" />
                <ellipse cx="40" cy={110 - Number(values[i]) * 11} rx="11" ry="6" fill="#37b06f" />
                <path d="M14 108 H46 L41 128 H19 Z" fill="#a8603a" />
              </svg>
            </>
          ) : (
            <Tally look={FIELDS[q.topic][0]} value={Number(values[i])} />
          )}
          <div className="text-sm">
            {t('day')} {day}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Three paths from one house: down or up, to fresh or salt water. */
function Routes({ q, home }: { q: Question; home: number }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {q.rows.map(([name, end, water]) => {
        const down = parseInt(end) < home;
        return (
          <div className="sci-cell" key={name}>
            <b>{name}</b>
            <svg viewBox="0 0 90 60" className="w-full" aria-hidden>
              <path d={down ? 'M4 12 H24 L66 48 H86 V58 H4 Z' : 'M4 48 H24 L66 12 H86 V58 H4 Z'} fill="#6ab89b" />
              <circle cx="14" cy={down ? 7 : 43} r="5" fill="#7a55d6" />
              <rect x="64" y={down ? 46 : 10} width="24" height="6" rx="3" fill="#2f80c9" />
            </svg>
            <div className="text-xs">{end}</div>
            <div className="text-sm">{water}</div>
          </div>
        );
      })}
    </div>
  );
}

function Magnet({ poles }: { poles: string[] }) {
  return (
    <span className="flex overflow-hidden rounded-lg text-lg font-bold text-white">
      {poles.map((p, i) => (
        <span key={i} className="grid h-11 w-12 place-items-center" style={{ background: p === 'N' ? '#c93b52' : '#2c6fc4' }}>
          {p}
        </span>
      ))}
    </span>
  );
}

/** The holes and beads are drawn to one scale, so the eye can compare them. */
const Hole = ({ size, bead }: { size: number; bead?: boolean }) => (
  <svg viewBox="0 0 60 60" className="mx-auto h-14 w-14" aria-hidden>
    {!bead && <rect x="1" y="1" width="58" height="58" rx="8" fill="#94a3b8" />}
    <circle cx="30" cy="30" r={size * 2} fill={bead ? '#d6457f' : 'var(--color-surface, #fff)'} />
  </svg>
);

const Beetle = ({ mark }: { mark: string }) => (
  <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden>
    <path d="M8 14 L40 38 M8 38 L40 14 M4 26 H44" stroke="#475569" strokeWidth="3" />
    <circle cx="24" cy="10" r="7" fill="#475569" />
    <ellipse cx="24" cy="27" rx="14" ry="17" fill="#c93b52" />
    <text x="24" y="34" textAnchor="middle" fontSize="20" fill="#fff">
      {mark}
    </text>
  </svg>
);

/** Whether this question's numbers are drawn here, and not written out. */
export const drawsClue = (q: Question) => q.kind === 'poles' || q.kind === 'sieve';

export function Scene({ q }: { q: Question }) {
  switch (q.kind) {
    case 'same':
    case 'change':
    case 'two':
      return <Setups q={q} />;
    case 'limit':
    case 'low':
    case 'high':
    case 'sum':
      return <Options q={q} />;
    case 'gap':
    case 'loss':
      return <BeforeAfter q={q} />;
    case 'read':
      return <Days q={q} />;
    case 'route':
      return <Routes q={q} home={q.diagram[0]} />;
    case 'count':
      return (
        <div className="flex flex-wrap justify-center gap-1">
          {q.items.map((mark, i) => (
            <Beetle key={i} mark={mark} />
          ))}
        </div>
      );
    case 'poles': {
      const [left, right] = q.rows.length
        ? [[q.rows[0][0], q.rows[1][0]], [q.rows[3][0], q.rows[4][0]]]
        : q.clue.split('|').map((m) => m.trim().split(' · '));
      return (
        <div className="flex items-center justify-center gap-4 py-2">
          <Magnet poles={left} />
          <Magnet poles={right} />
        </div>
      );
    }
    case 'sieve': {
      const [small, big] = q.clue.split(' · ').map((v) => parseInt(v));
      return (
        <div className="flex justify-center gap-6">
          {[small, big].map((v) => (
            <div key={v}>
              <Hole size={v} bead />
              {v} mm
            </div>
          ))}
        </div>
      );
    }
  }
  return null;
}

/** The gap to build across. Each part the child picks drops in. */
export function Span({ total, picks, choices }: { total: number; picks: string[]; choices: string[] }) {
  const cells = picks.flatMap((v) => Array<string>(Number(v)).fill(COLOURS[choices.indexOf(v)]));
  return (
    <div className="flex flex-wrap justify-center gap-0.5" aria-hidden>
      {Array.from({ length: Math.max(total, cells.length) }, (_, i) => (
        <span
          key={i}
          className={'h-6 w-5 rounded-[4px] border-2 ' + (i < total ? 'border-slate-500' : 'border-rose-600')}
          style={{ background: cells[i], borderStyle: cells[i] ? 'solid' : 'dashed' }}
        />
      ))}
    </div>
  );
}

/** The drawing on one answer, where the size is the point. */
export function ChoiceArt({ q, value, index }: { q: Question; value: string; index: number }) {
  const size = parseInt(value);
  if (q.kind === 'sieve') return <Hole size={size} />;
  if (q.kind === 'build')
    return (
      <span className="mb-1 flex justify-center gap-px">
        {Array.from({ length: size }, (_, i) => (
          <span key={i} className="h-4 w-2 rounded-[2px]" style={{ background: COLOURS[index] }} />
        ))}
      </span>
    );
  if (q.kind === 'down')
    return (
      <svg viewBox="0 0 80 80" className="mx-auto h-16 w-16" aria-hidden>
        <path d={'M6 78 L40 ' + (74 - size * 3.6) + ' L74 78 Z'} fill="#6ab89b" />
      </svg>
    );
  if (q.kind === 'shadow')
    return (
      <svg viewBox="0 0 90 40" className="mx-auto h-9 w-20" aria-hidden>
        <rect x="4" y="4" width="6" height="30" rx="2" fill="#a8603a" />
        <rect x="10" y="30" width={size * 4} height="6" rx="3" fill="#64748b" />
      </svg>
    );
  return null;
}
/** What each sample is made of, by how many mL it holds: a child can judge before the test. */
export const SOAKS = ['', 'rock', 'leaf', 'plank', 'paper', 'sock', 'cloth', 'wool', 'paper-towel', 'sponge'];
