import { Check, X } from 'lucide-react';
import { SvgAsset } from '../../assets/svg';
import { LetterWord, Picture } from '../kit/early/Picture';
import { pictureOf } from './words';

export function Pic({ word }: { word: string }) {
  const name = pictureOf(word);
  if (name.startsWith('kit-'))
    return (
      <span className="ke-img">
        <SvgAsset id={name} size="100%" untitled />
      </span>
    );
  return <Picture name={name} className="ke-img" />;
}

/** One written word in the letters Trace teaches, with its mark at the end. */
export function Written({ text, height }: { text: string; height: number }) {
  const [, body, mark] = text.match(/^(\w*)([.?]?)$/) ?? [];
  return (
    <span className="ke-written">
      {body && <LetterWord text={body} height={height} />}
      {mark && (
        <b className="ke-mark" style={{ fontSize: height * 0.8, lineHeight: `${height}px` }}>
          {mark}
        </b>
      )}
    </span>
  );
}
export const Sentence = ({ text, height = 36 }: { text: string; height?: number }) => (
  <span className="ke-sentence">
    {text.split(' ').map((word, i) => (
      <Written key={i} text={word} height={height} />
    ))}
  </span>
);

const SPOTS: Record<string, Record<string, [left: number, top: number]>> = {
  box: { on: [21, 16], in: [21, 60], by: [71, 67] },
  table: { on: [21, 13], under: [21, 67], by: [72, 67] },
};
/** A box or a table, with a thing on, in, under or by it. */
export function Room({ base, thing, spot, places }: { base: string; thing?: string; spot?: string; places?: (spot: string) => React.ReactNode }) {
  const at = (name: string) => ({ left: `${SPOTS[base][name][0]}%`, top: `${SPOTS[base][name][1]}%` });
  return (
    <span className="ke-room">
      {base === 'box' ? (
        <svg viewBox="0 0 100 80" className="ke-base">
          <rect x="8" y="36" width="50" height="42" rx="3" fill="#a9713d" />
          <rect x="12" y="40" width="42" height="34" rx="2" fill="#7d4f28" />
          <path d="M8 36H58V41H8ZM8 73H58V78H8Z" fill="#dba56c" />
        </svg>
      ) : (
        <svg viewBox="0 0 100 80" className="ke-base">
          <path d="M11 40V78M55 40V78" stroke="#a9713d" strokeWidth="5" strokeLinecap="round" />
          <rect x="4" y="34" width="58" height="8" rx="3" fill="#dba56c" />
        </svg>
      )}
      {thing && spot && (
        <span className="ke-spot" style={at(spot)}>
          <Pic word={thing} />
        </span>
      )}
      {places &&
        Object.keys(SPOTS[base]).map((name) => (
          <span key={name} className="ke-spot" style={at(name)}>
            {places(name)}
          </span>
        ))}
    </span>
  );
}

const wordHeight = (text: string) => (text.length > 5 ? 32 : text.length > 4 ? 38 : text.length > 3 ? 46 : 54);
/** Any card in `examples.ts`, drawn. */
export function Card({ value }: { value: string }) {
  const [body, name] = value.split('|');
  if (body === '@yes') return <Check className="ke-sign" data-yes strokeWidth={3} />;
  if (body === '@no') return <X className="ke-sign" strokeWidth={3} />;
  const [, kind, text] = body.match(/^@(\w+):(.*)$/) ?? [];
  if (!kind) return <Pic word={body} />;
  if (kind === 'L') return (
      <span className="ke-letter">
        <LetterWord text={text} height={92} />
      </span>
    );
  if (kind === 'w') return <Written text={text} height={wordHeight(text)} />;
  if (kind === 's') return <Sentence text={text} />;
  if (kind === 'g')
    return (
      <span className="ke-group">
        <span>
          {text.split(',').map((word) => (
            <Pic key={word} word={word} />
          ))}
        </span>
        <small>{name}</small>
      </span>
    );
  if (kind === 'p') {
    const [thing, spot, base] = text.split(',');
    return <Room base={base} thing={thing} spot={spot} />;
  }
  if (kind === 'many') {
    const [word, n] = text.split(',');
    return (
      <span className="ke-many">
        {Array.from({ length: Number(n) }, (_, i) => (
          <Pic key={i} word={word} />
        ))}
      </span>
    );
  }
  const [part, what] = text.split(',');
  if (part === 'picture') return <Pic word={what} />;
  return <span className={part === 'title' ? 'ke-title' : 'ke-writer'}>{part === 'title' ? what : `by ${what}`}</span>;
}
