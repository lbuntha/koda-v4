import React from "react";
import type { WorksheetSource } from "../../types";
import { ArtView, said } from "../boards/art";
import { waysToPay } from "./answers";
import { questionFor } from "./ask";
import { tx } from "./i18n";
import { picture, timeText, type Art, type Params, type Question, type Reply } from "./question";

const LETTERS = "ABCDEFGH";
/** The cards of a question, as they are printed. */
function cardsOf(reply: Reply): Art[] {
  if (reply.type === "choose") return reply.options;
  if (reply.type === "order") return reply.shown.map((i) => reply.cards[i]);
  if (reply.type === "all") return reply.cards;
  if (reply.type === "pattern" || reply.type === "fix") return reply.from.map(picture);
  return reply.type === "sort" ? reply.cards.map((c) => c.art) : [];
}
export function answerOf(reply: Reply): string {
  const letters = (at: number[]) => at.map((i) => LETTERS[i]).join(", ");
  switch (reply.type) {
    case "choose": return LETTERS[reply.right];
    case "type": case "build": return String(reply.want);
    case "order": return letters(reply.cards.map((_, i) => reply.shown.indexOf(i)));
    case "all": return letters(reply.right);
    case "sort": return reply.bins.map((_, bin) => letters(reply.cards.flatMap((c, i) => (c.bin === bin ? [i] : [])))).join(" / ");
    case "clock": return timeText(reply.want);
    case "graph": return reply.want.join(", ");
    case "pattern": return letters(reply.want);
    // The place that is wrong, and what belongs there.
    case "fix": { const at = reply.want.findIndex((v, i) => reply.from[v] !== reply.row[i]); return `${at + 1}: ${LETTERS[reply.want[at]]}`; }
    // Any other way that makes the amount is right too.
    case "pay": return waysToPay(reply).slice(0, reply.ways).map((way) => way.join(" + ")).join(" / ");
  }
}

const Blank: React.FC<{ className?: string }> = ({ className = "h-20 w-56" }) => <span className={`inline-block rounded-xl border-2 border-slate-500 ${className}`} />;

/** A sentence about the screen, which means nothing on paper. */
const ON_SCREEN = /\b(tap|type|drag|card|press|touch)\b|ចុច|អូស|វាយ/i;
const onPaper = (text: string) => text.split(/(?<=[.?!។])\s+/).filter((sentence) => !ON_SCREEN.test(sentence));

/** The same questions with a pencil. */
export const boardSheet: WorksheetSource<Params> = {
  build: (params, index) => questionFor(params, index),
  prompt: (q: Question) => said(q.ask),
  method: (q: Question) => onPaper(tx(`how.${q.mode}`)),
  // A number to hear needs somebody to read it out: it is printed only with the answers.
  printed: (q: Question) => ({ text: `${onPaper(said(q.ask)).join(" ")} ${tx(q.spoken ? "paper.hear" : `paper.${q.reply.type}`)}`, answer: answerOf(q.reply) }),
  figure: ({ art, reply }: Question) => {
    const [before, after] = reply.type === "type" ? reply.sum.split("□") : [];
    return (
      <span className="flex flex-col items-start gap-3 text-slate-900 [&_.text-ink]:!text-slate-900">
        {art && <span className="block w-80 max-w-full"><ArtView art={art} /></span>}
        {reply.type === "build" && [...(reply.beside ?? []), { name: reply.name, count: reply.begin }].map((row, i) => <span key={i} className="block w-80"><ArtView art={{ is: "groups", groups: [row] }} /></span>)}
        {reply.type === "pattern" && <span className="block w-96 max-w-full"><ArtView art={{ is: "pattern", places: [...reply.row, ...reply.want.map(() => null)], beat: reply.beat }} /></span>}
        {reply.type === "fix" && <span className="block w-96 max-w-full"><ArtView art={{ is: "pattern", places: reply.row, beat: reply.beat }} /></span>}
        {reply.type === "sort" && <span className="flex gap-3">{reply.bins.map((b, i) => <span key={i} className="flex flex-col font-bold">{said(b.line)}<Blank className="h-20 w-44" /></span>)}</span>}
        {cardsOf(reply).length > 0 && (
          <span className="flex flex-wrap gap-2">
            {cardsOf(reply).map((card, i) => <span key={i} className="flex min-h-16 min-w-24 items-center gap-2 rounded-xl border border-slate-400 p-2"><b>{LETTERS[i]}</b><span className="block min-w-16"><ArtView art={card} small /></span></span>)}
          </span>
        )}
        {reply.type === "type" ? <span className="flex items-center gap-2 text-2xl font-bold">{before}<Blank className="h-12 w-16" />{after}</span>
          : reply.type === "clock" ? <Blank className="size-32 !rounded-full" />
            : reply.type === "graph" ? reply.names.map((name) => <span key={name} className="flex items-center gap-2"><ArtView art={{ is: "picture", name }} small /><Blank className="h-12 w-64" /></span>)
              : reply.type === "choose" || reply.type === "all" || reply.type === "pattern" || reply.type === "fix" ? null : <Blank />}
      </span>
    );
  },
};
