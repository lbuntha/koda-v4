import { Picture } from '../kit/early/Picture';
import { Press } from '../kit/early';
import type { Card } from './round';
import { cell } from './maps';
import world from './world.svg';
import region from './region.svg';
import local from './local.svg';

function Tile({ value }: { value: string }) {
  if (!value || value === 'land') return null;
  if (value === '×' || value === '═' || value === '~')
    return <span aria-hidden>{value === '~' ? '≈' : value}</span>;
  if (value === 'river') return <span className="text-sky-900">≈</span>;
  return <Picture name={value} className="mx-auto size-10 object-contain" />;
}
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
  const picture = !board && !q.images.length && q.kind !== 'flags';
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
      {picture && <Picture name={q.pic} className="mx-auto size-16 object-contain" />}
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
      {photo ? (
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
          <div className={q.kind.startsWith('bio') ? 'we-sources' : 'we-records'}>
            {q.rows.map((row, i) => (
              <div key={i}>
                {row.map((item, k) => (
                  <span key={k}>{item}</span>
                ))}
              </div>
            ))}
          </div>
        )
      )}
    </div>
  );
}
