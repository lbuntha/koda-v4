import React from "react";

/** A fraction is written 3⁄8 in a line, and drawn one number over the other. */
const PIECE = /(\d+|□)⁄(\d+|□)|□/g;
export type Piece = { text: string } | { box: true } | { top: string; under: string };
export function piecesIn(line: string): Piece[] {
  const found: Piece[] = [];
  let from = 0;
  for (const match of line.matchAll(PIECE)) {
    if (match.index > from) found.push({ text: line.slice(from, match.index) });
    found.push(match[1] ? { top: match[1], under: match[2] } : { box: true });
    from = match.index + match[0].length;
  }
  return from < line.length ? [...found, { text: line.slice(from) }] : found;
}
export const Fraction: React.FC<{ top: React.ReactNode; under: React.ReactNode }> = ({ top, under }) => (
  <span className="inline-flex flex-col items-center align-middle leading-none" data-fraction=""><span className="px-1 pb-0.5">{top}</span><span className="h-[3px] w-full rounded-full bg-current" /><span className="px-1 pt-0.5">{under}</span></span>
);
/** Words and numbers, with any fraction in them drawn. */
export const Maths: React.FC<{ text: string }> = ({ text }) => (text.includes("⁄") ? <>{piecesIn(text).map((p, i) => ("top" in p ? <Fraction key={i} top={p.top} under={p.under} /> : <React.Fragment key={i}>{"box" in p ? "□" : p.text}</React.Fragment>))}</> : <>{text}</>);
