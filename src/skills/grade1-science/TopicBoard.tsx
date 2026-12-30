import type { ReactNode } from 'react';
import { Picture, PICTURES } from '../kit/early/Picture';
import type { Props as BoardProps } from './Board';
import { Figure, MiniSky, Moon, Piece, RowTest } from './Tests';
import { picture, type Sheet } from './explore';
import { cardsFor, listed, named, say } from './questions';
import { slot } from './slot';

type Props = BoardProps & { sheet: Sheet };
const arrows: Record<string, string> = {
  left: '←',
  right: '→',
  top: '↑',
  bottom: '↓',
  same: '=',
};
/** Choices that show a picture too. */
const choiceArt: Record<string, string> = {
  river: 'river',
  lake: 'lake',
  sea: 'sea',
  'in-pond': 'pond',
  'in-desert': 'desert',
  'use-light': 'torch',
  'use-sound': 'bell',
  'by-day': 'sun',
  'by-night': 'moon',
  wood: 'plank',
  metal: 'iron-nail',
  glass: 'glass',
};

/** What is on a card, above its name. */
function face(card: string, choice: boolean): ReactNode {
  if (choice) {
    if (arrows[card]) return <b aria-hidden>{arrows[card]}</b>;
    return choiceArt[card] ? <Picture name={choiceArt[card]} /> : null;
  }
  if (card.startsWith('phase-')) return <Moon phase={Number(card.slice(6))} />;
  if (/^(sun|sky)-/.test(card)) return <MiniSky name={card} />;
  if (card.startsWith('track-')) return <Piece kind={card.slice(6)} />;
  if (card.startsWith('flash-')) return <i className="gx-flash" data-long={card === 'flash-long'} />;
  const name = picture(card);
  return name && PICTURES.has(name) ? <Picture name={name} /> : null;
}
function Cards({ scene: s, parts, choose, row }: Props & { row: number }) {
  const list = listed(s);
  const { kind } = s.sheet!;
  const full = parts.length >= s.target.length;
  const cards = cardsFor(s, row);
  return (
    <div className="gx-cards" data-count={cards.length} data-text={cards.every((c) => !face(c, s.choices.includes(c)))}>
      {cards.map((card, i) => {
        const on = list ? kind !== 'repeat' && parts.includes(i) : parts[row] === i;
        const spent = kind === 'order' && on;
        return (
          <button
            type="button"
            key={card}
            data-early={slot(row, i)}
            aria-pressed={on}
            disabled={!choose || spent || (list && full && !on)}
            onClick={() => choose?.(row, i)}
          >
            {face(card, s.choices.includes(card))}
            <small>{named(s, card)}</small>
          </button>
        );
      })}
    </div>
  );
}
/** The places an ordered answer or a signal fills, one tap at a time. */
function Slots({ scene: s, parts, sheet }: Props) {
  const cards = sheet.cards![0];
  const from = ['cycle', 'acycle'].includes(s.mode) ? sheet.heads![0] : null;
  return (
    <ol className="gx-slots" data-arrows={sheet.kind === 'order'} data-kind={sheet.kind}>
      {from && <li data-from>{face(from, false)}</li>}
      {s.target.map((_, i) => {
        const card = cards[parts[i]];
        return (
          <li key={i} aria-label={card ? named(s, card) : say('aria.empty', { n: i + 1 })} data-full={!!card}>
            {card ? face(card, false) : <span aria-hidden>{i + 1}</span>}
          </li>
        );
      })}
    </ol>
  );
}
/** A lamp, a cat, and nine squares between them. */
function Beam({ scene: s, parts, choose, show }: Props) {
  const [a, , c] = s.values;
  const place = (i: number) => [i % 3, Math.floor(i / 3)];
  const [ax, ay] = place(a);
  const [cx, cy] = place(c);
  const step = [Math.sign(cx - ax), Math.sign(cy - ay)];
  const at = (x: number, y: number) => ({
    left: (x + 1.5) * 20 + '%',
    top: (y + 1.5) * 20 + '%',
  });
  const stop = show ? place(parts[0]) : [cx + step[0], cy + step[1]];
  const line = [(ax - step[0] + 1.5) * 20, (ay - step[1] + 1.5) * 20, (stop[0] + 1.5) * 20, (stop[1] + 1.5) * 20];
  return (
    <div className="gx-beam">
      <svg viewBox="0 0 100 100" aria-hidden>
        <line x1={line[0]} y1={line[1]} x2={line[2]} y2={line[3]} />
      </svg>
      <span style={at(ax - step[0], ay - step[1])}>
        <Picture name="lamp-on" />
      </span>
      <span style={at(cx + step[0], cy + step[1])}>
        <Picture name="cat" />
      </span>
      {Array.from({ length: 9 }, (_, i) => (
        <button
          type="button"
          key={i}
          style={at(...(place(i) as [number, number]))}
          data-early={slot(0, i)}
          aria-label={say('aria.square', { n: i + 1 })}
          aria-pressed={parts[0] === i}
          disabled={!choose}
          onClick={() => choose?.(0, i)}
        >
          {parts[0] === i && <Picture name="book" />}
        </button>
      ))}
    </div>
  );
}
/** One unit topic: its live picture, then a tray, slots, or one row for each part. */
export function TopicBoard(p: Props) {
  const { scene: s, sheet, show } = p;
  const { kind, heads } = sheet;
  if (kind === 'cell')
    return (
      <div className="gs-scene gx" data-kind={s.mode}>
        <Beam {...p} />
      </div>
    );
  const rows = !kind && (s.target.length > 1 || (heads && s.mode !== 'nextsky'));
  return (
    <div className="gs-scene gx" data-kind={s.mode}>
      <Figure scene={s} show={show} parts={p.parts} />
      {kind === 'tray' && heads && (
        <div className="gx-clues">
          {heads.map((head) => (
            <b key={head}>{say('word.' + head)}</b>
          ))}
        </div>
      )}
      {(kind === 'order' || kind === 'repeat') && <Slots {...p} />}
      {rows ? (
        s.target.map((_, row) => {
          const head = heads?.[row];
          const name = head && picture(head);
          const test = RowTest({ scene: s, row, show });
          return (
            <div className="gs-line gx-row" key={row} data-shake={show && s.mode === 'ring' && s.target[row] === 0}>
              <div className="gx-head" data-shake={show && s.mode === 'shakes'}>
                {test ?? (name && <Picture name={name} />)}
                {head && <span>{say('word.' + head)}</span>}
              </div>
              <Cards {...p} row={row} />
            </div>
          );
        })
      ) : (
        <Cards {...p} row={0} />
      )}
    </div>
  );
}
