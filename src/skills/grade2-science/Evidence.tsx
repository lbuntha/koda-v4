import { Picture } from '../kit/early/Picture';
import { type Question, t } from './round';
import { pictureOf, picturesOf } from './pictures';
import { drawsClue, Scene, Span } from './Scenes';

function Diagram({ q }: { q: Question }) {
  const [a, b] = q.diagram;
  if (q.kind === 'arrow')
    return (
      <svg viewBox="0 0 160 110" className="mx-auto h-28" aria-hidden>
        <g transform={'rotate(' + a * 90 + ' 80 55)'}>
          <circle cx="80" cy="55" r={18 + b * 3} fill="#369cdd" />
          <circle cx={80 - 18 - b * 3} cy="55" r="7" fill="#852e98" stroke="white" strokeWidth="2" />
        </g>
      </svg>
    );
  if (q.kind === 'plant') {
    const [x, y] = [
      [110, 142],
      [110, 84],
      [66, 88],
      [110, 30],
      [145, 77],
    ][a];
    return (
      <svg viewBox="0 0 220 160" className="mx-auto h-40" aria-hidden>
        <rect x="12" y="115" width="196" height="45" rx="14" fill="#d8b79b" />
        <path
          d="M110 120V26M110 96L66 88M110 65Q147 42 145 77"
          stroke="#198658"
          strokeWidth="6"
          fill="none"
        />
        <path d="M110 116V155M110 130L86 150M110 127L135 151" stroke="#835032" strokeWidth="4" />
        <path d="M100 94 Q40 105 38 65 Q90 58 100 94" fill="#4aaa5b" />
        {[0, 60, 120, 180, 240, 300].map((v) => (
          <ellipse
            key={v}
            cx="110"
            cy="16"
            rx="9"
            ry="13"
            fill="#df66ac"
            transform={'rotate(' + v + ' 110 30)'}
          />
        ))}
        <circle cx="110" cy="30" r="9" fill="#9e326d" />
        <circle cx="145" cy="77" r="15" fill="#eb5947" />
        <circle cx={x} cy={y} r="20" fill="none" stroke="#673ad5" strokeWidth="4" strokeDasharray="6 3" />
      </svg>
    );
  }
  if (q.kind === 'fold')
    return (
      <div className="mx-auto flex max-w-xs rounded-xl border-2 border-sky-600 bg-sky-100">
        {Array.from({ length: a + 1 }, (_, i) => (
          <div key={i} className="h-20 flex-1 border-dashed border-sky-600 first:border-0 border-l-2" />
        ))}
      </div>
    );
  if (q.kind === 'profile' || q.kind === 'scale') {
    const vertical = q.kind === 'profile' || q.clue === '°C';
    return (
      <svg viewBox="0 0 300 150" className="mx-auto w-full max-w-xs" aria-hidden>
        {vertical ? (
          q.kind === 'profile' ? (
            <path d={'M54 135 L130 ' + (135 - b * 11) + ' L215 124 L271 98 V135Z'} fill="#6ab89b" />
          ) : (
            <rect x="65" y={135 - b * 11} width="32" height={b * 11} rx="4" fill="#c94668" />
          )
        ) : (
          <rect x="20" y="52" width={b * 26} height="22" rx="4" fill="#0c998a" />
        )}
        {Array.from({ length: 11 }, (_, i) => (
          <g
            key={i}
            transform={
              vertical ? 'translate(43 ' + (135 - i * 11) + ')' : 'translate(' + (20 + i * 26) + ' 80)'
            }
          >
            <path
              d={vertical ? 'M0 0 H230' : 'M0 0 v12'}
              stroke="currentColor"
              opacity=".35"
              strokeDasharray={vertical ? '4 3' : undefined}
            />
            {i % 2 === 0 && (
              <text
                x={vertical ? -15 : 0}
                y={vertical ? 5 : 32}
                textAnchor="middle"
                fill="currentColor"
                fontSize="15"
              >
                {a + i}
              </text>
            )}
          </g>
        ))}
      </svg>
    );
  }
  return null;
}

/** Questions whose numbers are drawn; the rest write them in a table. */
const DRAWN = ['same', 'change', 'two', 'limit', 'low', 'high', 'sum', 'gap', 'loss', 'read', 'route', 'count', 'poles', 'sieve'];

export function Evidence({ q, picks = [] }: { q: Question; picks?: string[] }) {
  const drawn = DRAWN.includes(q.kind);
  const groups =
    q.kind === 'diverse' ? [q.items.slice(0, q.diagram[0]), q.items.slice(q.diagram[0])] : [q.items];
  // The clue's own picture; or none, when the answers bring theirs.
  const pic = drawn ? '' : pictureOf(q.topic, q.clue) ?? (!q.trial && picturesOf(q.topic, q.choices) ? '' : q.pic);
  if (!pic && !q.clue && !q.diagram.length && !q.items.length && !q.rows.length) return null;
  return (
    <div className="sci-evidence">
      {pic && !q.diagram.length && !q.items.length && (
        <Picture name={pic} className="mx-auto h-20 w-20 object-contain" />
      )}
      {q.clue && !drawsClue(q) && <p className="whitespace-pre-wrap">{q.clue}</p>}
      <Diagram q={q} />
      {drawn && <Scene q={q} />}
      {q.kind === 'build' && <Span total={q.diagram[0]} picks={picks} choices={q.choices} />}
      {groups.map(
        (group, k) =>
          !drawn &&
          group.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-1" key={k}>
              {groups.length > 1 && <b>{k ? 'B' : 'A'}</b>}
              {group.map((item, i) => (
                <div key={i}>
                  <Picture name={item} className={q.kind === 'rocks' ? 'h-16 w-16' : 'h-8 w-8'} />
                  {q.kind === 'rocks' && 'ABC'[i]}
                </div>
              ))}
            </div>
          ),
      )}
      {!drawn && q.rows.length > 0 && (
        <table className="mx-auto">
          <tbody>
            {q.rows.map((row, i) => (
              <tr key={i}>
                {row.map((v, j) => (
                  <td key={j}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Model({ q, value, index }: { q: Question; value: number; index: number }) {
  const ratio = value / q.trial!.max;
  if (q.kind === 'pour') {
    const width = index ? 100 : 50;
    const height = 3200 / width;
    return (
      <svg viewBox="0 0 120 95" className="mx-auto h-20" aria-hidden>
        <rect
          className="sci-rise"
          x={60 - width / 2}
          y={85 - height}
          width={width}
          height={height}
          fill="#38bdf8"
        />
        <path
          d={
            'M' +
            (60 - width / 2) +
            ' ' +
            (76 - height) +
            ' v' +
            (height + 10) +
            ' h' +
            width +
            ' v-' +
            (height + 10)
          }
          stroke="#3971af"
          strokeWidth="3"
          fill="none"
        />
      </svg>
    );
  }
  if (q.topic === 's05-03' || q.topic === 's05-04') {
    return (
      <div className="mr-9 h-11 border-b-2 border-slate-400">
        <div className="sci-run" style={{ width: ratio * 100 + '%' }}>
          <Picture name="car" className="relative left-full h-10 w-10 max-w-none" />
        </div>
      </div>
    );
  }
  if (q.kind === 'magnet')
    return (
      <div className="relative flex h-14 items-center justify-between">
        <div className="sci-run" style={{ width: value ? 'calc(100% - 4rem)' : '0%' }}>
          <Picture
            name={pictureOf(q.topic, q.trial!.names[index]) ?? 'iron-ball'}
            className="relative left-full h-9 w-9 max-w-none object-contain"
          />
        </div>
        <Picture name="magnet" className="h-11 w-11" />
      </div>
    );
  if (q.kind === 'shadowTest')
    return (
      <div className="flex h-14 items-end">
        <div className="h-10 w-2 bg-teal-600" />
        <div className="sci-fluid h-3 rounded-r bg-slate-500" style={{ width: ratio * 100 + '%' }} />
      </div>
    );
  if (q.kind === 'bridge' || q.topic === 's13-03') {
    const folded = q.trial!.names[index] === t('folded');
    return (
      <svg viewBox="0 0 132 58" className="mx-auto h-16" aria-hidden>
        <path d="M10 55V30 M122 55V30" stroke="#588299" strokeWidth="18" />
        <path
          d={
            folded ? 'M2 29 L18 20 L34 29 L50 20 L66 29 L82 20 L98 29 L114 20 L130 29' : 'M2 26 Q66 37 130 26'
          }
          stroke="#8974d4"
          strokeWidth="5"
          fill="none"
        />
        {Array.from({ length: value }, (_, j) => (
          <circle
            className="sci-rise"
            key={j}
            cx={16 + (j % 8) * 14}
            cy={folded ? 14 - 10 * Math.floor(j / 8) : 24 - 10 * Math.floor(j / 8)}
            r="5"
            fill="#469eac"
          />
        ))}
      </svg>
    );
  }
  return null;
}

export function Results({
  q,
  mark,
  choose,
  repeat = false,
}: {
  q: Question;
  mark?: number;
  choose?: (i: number) => void;
  repeat?: boolean;
}) {
  const trial = q.trial!;
  return (
    <div className="space-y-2">
      <p className="text-center font-semibold">
        {t(repeat ? 'repeat' : 'model')} · {trial.unit}
      </p>
      <div className="flex gap-2">
        {trial.results.map((value, i) => {
          const name = q.kind === 'pour' ? t(i ? 'after' : 'before') : trial.names[i];
          const contents = (
            <>
              <b>{name}</b>
              <Model q={q} value={value} index={i} />
              {q.kind === 'water' ? (
                <>
                  <div className="grid grid-cols-5 gap-0.5">
                    {Array.from({ length: 10 }, (_, k) => (
                      <span
                        key={k}
                        className={'aspect-square rounded-sm ' + (k < value ? 'bg-sky-600' : 'bg-slate-300')}
                      />
                    ))}
                  </div>
                  <div>
                    {t('held')} {value}
                  </div>
                  <div>
                    {t('drained')} {10 - value}
                  </div>
                </>
              ) : q.kind === 'magnet' ? (
                <div>{value ? '→' : '·'}</div>
              ) : (
                <>
                  <div className="my-1 h-4 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="sci-fluid h-full rounded-full bg-sky-600"
                      style={{ width: (value * 100) / trial.max + '%' }}
                    />
                  </div>
                  {value}
                </>
              )}
            </>
          );
          return choose ? (
            <button
              type="button"
              key={i}
              className="sci-cell"
              aria-pressed={mark === i}
              onClick={() => choose(i)}
            >
              {contents}
            </button>
          ) : (
            <div key={i} className="sci-cell">
              {contents}
            </div>
          );
        })}
      </div>
    </div>
  );
}
