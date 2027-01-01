import { Picture } from '../kit/early/Picture';
import { Press } from '../kit/early';
import { BLOCKS, Cup, Tally, TallyCard, type Look } from '../kit/early/Tally';
import type { Card } from './round';
import { pictureOf, picturesOf } from './pictures';
import { cell } from './maps';
import world from '../kit/board/maps/world.svg';
import region from '../kit/board/maps/region.svg';
import local from '../kit/board/maps/local.svg';

function Tile({ value }: { value: string }) {
  if (!value || value === 'land') return null;
  if (value === '×' || value === '═' || value === '~')
    return <span aria-hidden>{value === '~' ? '≈' : value}</span>;
  if (value === 'river') return <span className="text-sky-900">≈</span>;
  return <Picture name={value} className="mx-auto size-10 object-contain" />;
}
/** How each amount is drawn, by lesson. Plain blocks for the rest. */
const LOOKS: Record<string, Look[]> = {
  'c02-06': ['mountain'],
  'c04-06': ['coin', 'sun'],
  'c06-05': ['basket'],
  'c15-02': ['bottle-flat'],
  'c15-03': ['bucket'],
  'c15-05': ['tree-middle'],
  'c15-06': ['sun', 'coin'],
};

/** The amounts of a question, drawn to be counted rather than read from a table. */
function Amounts({ q }: { q: Card }) {
  const looks = LOOKS[q.topic] ?? [BLOCKS, BLOCKS];
  const card = 'we-amount';
  if (q.kind === 'split') return <Tally look={looks[0]} value={q.values[0] * 2} />;
  if (q.kind === 'allocate') {
    const [[, need, before], ...people] = q.rows;
    return (
      <div className="grid w-full grid-cols-2 gap-2">
        {people.map(([name, wants, has]) => (
          <div className={card} key={name}>
            <b>{name}</b>
            <div className="text-xs font-semibold text-muted">
              {need} {wants} · {before} {has}
            </div>
            <div className="mt-1 flex flex-wrap justify-center gap-1">
              {Array.from({ length: Number(wants) }, (_, i) => (
                <span key={i} className={'size-5 rounded-full border-2 border-violet-600 ' + (i < Number(has) ? 'bg-violet-600' : 'border-dashed')} />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (q.kind === 'lake' || q.kind === 'save')
    return (
      <div className="grid w-full grid-cols-2 gap-2">
        {q.rows[0].map((name, i) => (
          <div className={card} key={name}>
            <b>{name}</b>
            {q.kind === 'lake' ? <Cup value={Number(q.rows[1][i])} /> : <Tally look={looks[0]} value={Number(q.rows[1][i])} />}
            {q.rows[1][i]}
          </div>
        ))}
      </div>
    );
  const site = q.kind === 'site';
  return (
    <div className="grid w-full grid-cols-3 gap-2">
      {(site ? q.rows.slice(1) : q.rows).map(([name, ...values]) => (
        <TallyCard key={name} className={card} name={name} fields={site ? q.rows[0].slice(1) : []} looks={looks} values={values.map(Number)} />
      ))}
    </div>
  );
}
const AMOUNTS = ['min', 'site', 'allocate', 'split', 'lake', 'save'];

export function BoardView({
  q,
  picks = [],
  path = [],
  onPick,
}: {
  q: Card;
  picks?: string[];
  path?: number[];
  onPick?: (i: number) => void;
}) {
  const { board } = q;
  const grid = board?.tiles;
  const amounts = AMOUNTS.includes(q.kind);
  // The clue's own picture; none when the answers or the amounts bring theirs.
  const own = pictureOf(q.clue);
  const picture = !board && !q.images.length && q.kind !== 'flags' && !amounts && (!!own || !picturesOf(q.options));
  const photo =
    q.kind === 'flags' ||
    q.kind === 'caption' ||
    q.kind === 'legend' ||
    !!q.purchase ||
    q.kind === 'market' ||
    q.kind === 'need' ||
    q.kind === 'forgone' ||
    q.kind === 'changeMoney';
  return (
    <div className="we-evidence">
      {picture && <Picture name={own ?? q.pic} className="mx-auto size-16 object-contain" />}
      {q.clue && <p className="text-balance font-bold">{q.clue}</p>}
      {board?.map && (
        <div className="we-map">
          <img alt="" src={{ world, region, local }[board.map]} />
          {board.points!.map(([x, y], i) => (
            <span
              className={q.kind === 'mekong' ? 'we-city' : 'we-dot'}
              key={i}
              style={{ left: x + '%', top: y + '%' }}
            >
              {board.numbers![i]}
            </span>
          ))}
        </div>
      )}
      {grid && (
        <div className="we-grid">
          <div />{' '}
          {Array.from('ABCD', (s) => (
            <b key={s}>{s}</b>
          ))}
          {Array.from({ length: 4 }, (_, j) => (
            <div className="contents" key={j}>
              <b>{j + 1}</b>
              {grid.slice(j * 4, j * 4 + 4).map((v, k) => {
                const i = j * 4 + k;
                const step = path.indexOf(i);
                const active = step >= 0 || picks.includes(cell(i));
                const name =
                  v === '~'
                    ? 'water'
                    : v === 'river'
                      ? 'river'
                      : v === 'land'
                        ? 'land'
                        : v === '×'
                          ? 'block'
                          : 'tile';
                const content = (
                  <>
                    <Tile value={v} />
                    {step >= 0 && <strong>{step + 1}</strong>}
                    {active && q.kind === 'grid' && <Tile value="school" />}
                    {active && q.kind === 'town' && <Tile value="hospital" />}
                  </>
                );
                return board!.start !== undefined || q.options.length === 16 ? (
                  <Press
                    key={i}
                    name={'tile-' + i}
                    label={cell(i)}
                    className={'we-tile ' + name}
                    disabled={!onPick}
                    pressed={active}
                    onClick={() => onPick?.(i)}
                  >
                    {content}
                  </Press>
                ) : (
                  <div className={'we-tile ' + name} key={i}>
                    {content}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
      {amounts ? (
        <Amounts q={q} />
      ) : photo ? (
        <div className="we-cards">
          {q.rows.map((row, i) => (
            <div key={i}>
              <Picture name={q.images[i]} className="mx-auto size-12 object-contain" />
              <span>{row.join(' · ')}</span>
            </div>
          ))}
        </div>
      ) : (
        q.rows.length > 0 && (
          <div className={q.kind.startsWith('bio') ? 'we-sources' : board?.map ? 'we-key' : 'we-records'}>
            {q.rows.map((row, i) => (
              <div key={i}>
                {row.map((item, k) => (
                  <span key={k}>
                    {pictureOf(item) && <Picture name={pictureOf(item)!} className="me-1 inline-block size-7 object-contain" />}
                    {item}
                  </span>
                ))}
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}
