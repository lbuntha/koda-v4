import { ReadingPaper } from "./replies/reading";
import React from "react";
import type { WorksheetSource } from "../../types";
import { ArtView, Frame } from "./art";
import { DrawnLine, NumberLine, Seats } from "./art/lines";
import { SceneView } from "./art/scenes";
import { Bottle, CupArt } from "./art/measures";
import { GridArt } from "./art/shapes";
import { solutionOf } from "./answers";
import type { BoardSkill } from "./Board";
import { dotAt, DOTS, PUZZLES } from "./geometry";
import { Fraction, Maths, piecesIn } from "./maths";
import { inWords } from "./numerals";
import { expectedOf, grouped, placesOf, timeText, worth, type Art, type Params, type Question, type Reply } from "./question";
import { StreetMap, WorldMap, type MapLabel } from "./maps";
import { kt, sayWith, useSaid, WordsProvider, type Say } from "./words";

const LETTERS = "ABCDEFGH";
const span = (n: number) => Array.from({ length: n }, (_, i) => i);
/** The cards of a question, as they are printed. */
const cardsOf = (reply: Reply): Art[] => (reply.type === "choose" ? reply.options : reply.type === "order" ? reply.shown.map((i) => reply.cards[i]) : reply.type === "sort" ? reply.cards.map((c) => c.art) : reply.type === "pick" ? reply.items.map(({ name, label }) => ({ is: "cards", cards: [{ name, label }] })) : []);

export function answerOf(reply: Reply, said: Say): string {
  switch (reply.type) {
    case "write": return [...reply.want, ...(reply.verdict === undefined ? [] : [kt(reply.verdict ? "right" : "notRight")])].join(", ");
    case "tiles": return inWords(reply.n);
    case "pin": return LETTERS[reply.right];
    case "route": return kt("blocksLong", { n: solutionOf(reply).list.length });
    case "trial": return reply.want === 2 ? said(reply.same) : "AB"[reply.want];
    case "choose": return LETTERS[reply.right];
    case "order": return reply.cards.map((_, i) => LETTERS[reply.shown.indexOf(i)]).join(", ");
    case "sort": return reply.bins.map((bin, at) => `${said(bin)}: ${reply.cards.flatMap((c, i) => (c.bin === at ? [LETTERS[i]] : [])).join(", ")}`).join(" / ");
    case "pay": { const made = solutionOf(reply); return [...(made.found ?? []), made.list].map((way) => way.map(grouped).join(" + ")).join(" / "); }
    case "blocks": if (reply.goal === "other") return solutionOf(reply).list.slice(0, reply.start.length).join(", "); return expectedOf(reply);
    case "clock": return timeText(reply.want);
    case "parts": return reply.rows.flatMap((r) => (r.right === undefined ? [] : [said(r.options[r.right])])).join(" ");
    case "pick": return kt("suchAs", { list: solutionOf(reply).list.map((i) => reply.items[i].label).join(" + ") });
    case "cut": return solutionOf(reply).list.join(", ");
    case "pairs": return kt(reply.n % 2 ? "odd" : "even");
    case "share": return kt("groupsOf", { count: reply.things / reply.each, n: reply.each });
    case "array": return reply.want.join(" × ");
    case "chart": return reply.want.join(", ");
    case "dots": case "edges": case "turn": case "paint": return kt("askGrownUp");
    default: return expectedOf(reply);
  }
}

const Blank: React.FC<{ className?: string }> = ({ className = "h-24 w-64" }) => <span className={`inline-block rounded-xl border-2 border-slate-500 ${className}`} />;
/** A sentence about the screen, which means nothing on paper. */
const ON_SCREEN = /\b(tap|type|drag|card|press|touch|button)\b|ចុច|អូស|វាយ/i;
const onPaper = (text: string) => text.split(/(?<=[.?!។])\s+/).filter((s) => !ON_SCREEN.test(s));

/** What there is to work on, for each way of answering. */
const Paper: React.FC<{ reply: Reply }> = ({ reply }) => {
  const said = useSaid(), blank = <Blank className="h-11 w-14" />;
  switch (reply.type) {
    case "write": return <>{reply.lines.map((line, i) => <span key={i} className="flex items-center whitespace-pre text-2xl font-bold">{reply.labels?.[i] && <span className="pr-2 text-lg"><Maths text={said(reply.labels[i])} /></span>}{piecesIn(line).map((p, j) => <React.Fragment key={j}>{"box" in p ? blank : "top" in p ? <Fraction top={p.top === "□" ? blank : p.top} under={p.under === "□" ? blank : p.under} /> : p.text}</React.Fragment>)}</span>)}</>;
    case "column": return <span className="flex flex-col items-start"><ArtView art={{ is: "sum", a: reply.a, b: reply.b, op: reply.op }} /><Blank className="ml-6 mt-1 h-11 w-24" /></span>;
    case "blocks": return <span className="flex flex-col gap-2">{reply.goal !== "build" && <ArtView art={{ is: "blocks", sets: [reply.goal === "take" ? placesOf(worth(reply.start), reply.start.length) : reply.start] }} />}<Blank /></span>;
    case "mark": return <span className="block w-96 max-w-full">{reply.look === "seats" ? <Seats seats={reply.to} at={0} /> : reply.look === "ruler" ? <DrawnLine long={reply.to} to={0} /> : reply.look === "strip" ? <ArtView art={{ is: "strips", rows: [{ parts: reply.to, shaded: 0 }] }} /> : <NumberLine from={reply.from} to={reply.to} by={reply.by} named={reply.named} whole={reply.whole} years={reply.years} />}</span>;
    case "route": return <span className="block w-72 max-w-full"><StreetMap plan={reply.plan} /></span>;
    case "pin": return <span className="flex w-96 max-w-full flex-col gap-1"><b className="text-lg">{said(reply.find)}</b><WorldMap map={reply.map} halves={reply.halves} labels={[...(reply.labels ?? []), ...reply.pins.map((at, i): MapLabel => ({ at, letter: LETTERS[i] }))]} /></span>;
    case "reading": return <ReadingPaper card={reply} />;
    case "trial": return <span className="flex gap-3">{reply.sides.map((s, i) => <span key={i} className="flex w-44 flex-col gap-1 rounded-xl border border-slate-400 p-2 text-base"><b>{"AB"[i]}. {said(s.label)}</b><SceneView scene={s.scene} n={null} part={0} /><span>{s.results.map((r) => (typeof r === "number" ? r : said({ key: r }))).join(" / ")} {reply.unit && said(reply.unit)}</span></span>)}</span>;
    case "plot": return <svg viewBox={`0 0 ${reply.want.length * 40 + 40} ${reply.rows * 28 + 50}`} className="w-64">{span(reply.rows + 1).map((i) => <g key={i}><path d={`M36 ${i * 28 + 12}H${reply.want.length * 40 + 30}`} stroke="#94a3b8" /><text x={30} y={i * 28 + 16} textAnchor="end" fontSize={12}>{(reply.rows - i) * reply.by}</text></g>)}{reply.want.map((_, c) => <g key={c}><path d={`M${c * 40 + 56} 12V${reply.rows * 28 + 12}`} stroke="#94a3b8" /><text x={c * 40 + 56} y={reply.rows * 28 + 30} textAnchor="middle" fontSize={12}>{c + 1}</text></g>)}</svg>;
    case "deal": return <span className="flex flex-col gap-2"><ArtView art={{ is: "blocks", sets: [reply.start] }} /><span className="flex items-center gap-2 text-2xl font-bold">{worth(reply.start)} ÷ {reply.by} ={blank}{reply.rest && <>{kt("leftOver")}{blank}</>}</span></span>;
    case "hop": return <span className="flex w-96 max-w-full flex-col gap-1"><NumberLine from={reply.from} to={reply.to} by={Math.abs(reply.hop)} named={[reply.start]} /><Paper reply={{ type: "write", lines: [reply.line], want: [String(reply.want)] }} /></span>;
    case "guess": return <ArtView art={{ is: "dial", kg: reply.kg, max: reply.max }} />;
    case "frames": return <span className="flex gap-3"><Frame dots={span(10).map((i) => (i < reply.a ? 1 : 0))} /><Frame dots={span(10).map((i) => (reply.op === "+" ? (i < reply.b ? 2 : 0) : i < reply.a - 10 ? 1 : 0))} /><span className="text-2xl font-bold">{reply.a} {reply.op} {reply.b} =</span><Blank className="h-11 w-14" /></span>;
    case "share": return <span className="flex flex-col gap-2"><ArtView art={{ is: "groups", name: reply.name, counts: [reply.things] }} /><Blank /></span>;
    case "pairs": return <ArtView art={{ is: "array", name: reply.name, rows: Math.ceil(reply.n / 7), cols: Math.min(7, reply.n) }} />;
    case "array": return reply.goal === "make" ? <Blank /> : <span className="flex items-center gap-4">{reply.name ? <ArtView art={{ is: "array", name: reply.name, rows: reply.begin[0], cols: reply.begin[1] }} /> : <GridArt cols={reply.begin[1]} rows={reply.begin[0]} />}<Blank className="h-28 w-36" /></span>;
    case "chart": return <span className="flex flex-col gap-2">{reply.names.map((name) => <span key={name} className="flex items-center gap-2"><ArtView art={{ is: "picture", name }} small /><Blank className="h-12 w-64" /></span>)}</span>;
    case "cut": return <span className="grid h-16 w-80 border-2 border-slate-700" style={{ gridTemplateColumns: `repeat(${reply.width}, 1fr)` }}>{span(reply.width).map((i) => <span key={i} className="border-r border-dashed border-slate-400 last:border-0" />)}</span>;
    case "paint": return <GridArt cols={reply.cols} rows={reply.rows} />;
    case "edges": return <GridArt cols={reply.cols} rows={reply.rows} bite={reply.bite} />;
    case "dots": return <svg viewBox={`0 0 ${(reply.board ?? DOTS) * 40} ${(reply.board ?? DOTS) * 40}`} className="size-40">{span((reply.board ?? DOTS) ** 2).map((i) => { const [x, y] = dotAt(i, reply.board); return <circle key={i} cx={20 + x * 40} cy={20 + y * 40} r={4} fill="#334155" />; })}<path d={`M${reply.begin.map((i) => dotAt(i, reply.board).map((v) => 20 + v * 40)).join("L")}`} stroke="#334155" strokeWidth={3} /></svg>;
    case "clock": return <Blank className="size-32 !rounded-full" />;
    case "sort": return <span className="flex gap-3">{reply.bins.map((b, i) => <span key={i} className="flex flex-col font-bold">{said(b)}<Blank className="h-16 w-40" /></span>)}</span>;
    case "parts": return <span className="flex flex-col gap-2">{reply.rows.map((r, i) => <span key={i} className="flex flex-col text-base"><b>{r.about ? said(r.about) : i + 1}</b>{r.options.map((o, j) => <span key={j}>○ {said(o)}</span>)}</span>)}</span>;
    case "choose": case "pick": return null;
    case "fill": return <span className="flex flex-wrap items-end gap-2"><Bottle share={1} litres={reply.litres} />{span(reply.cups).map((i) => <CupArt key={i} />)}<Blank className="h-11 w-14" /></span>;
    case "turn": { const { whole, stays, piece } = PUZZLES[reply.puzzle]; return <span className="flex gap-3">{[whole, stays, piece].map((points, i) => <svg key={i} viewBox="-1 -0.9 6 5.8" className="h-32"><polygon points={points} fill={i ? "#e2e8f0" : "none"} stroke="#334155" strokeWidth={0.07} /></svg>)}</span>; }
    default: return <Blank />;
  }
};

/** The same questions with a pencil. */
export function createSheet({ t, lessonOf, ask }: Pick<BoardSkill, "t" | "lessonOf" | "ask">): WorksheetSource<Params> {
  const said = sayWith(t), { questionFor } = ask;
  return {
  build: (params, index) => questionFor(params, index, 0, true),
  prompt: (q: Question) => said(q.ask),
  method: (q: Question) => onPaper(t(`how.${lessonOf(q.mode)}`)),
  printed: (q: Question) => ({ text: q.reply.type === "reading" ? said(q.ask).replace(/\bType\b/g, "Write").replace(/\bPin\b/g, "Underline") : `${onPaper(said(q.ask)).join(" ")} ${kt(`paper.${q.reply.type}`)}`.trim(), answer: answerOf(q.reply, said) }),
  figure: ({ art, reply }: Question) => (
    <WordsProvider value={said}>
    <span className="flex flex-col items-start gap-3 text-slate-900 [&_.text-ink]:!text-slate-900">
      {art && <span className="block w-80 max-w-full"><ArtView art={art} /></span>}
      <Paper reply={reply} />
      {cardsOf(reply).length > 0 && <span className="flex flex-wrap gap-2">{cardsOf(reply).map((card, i) => <span key={i} className="flex min-h-14 min-w-24 items-center gap-2 rounded-xl border border-slate-400 p-2"><b>{LETTERS[i]}</b><span className="block min-w-14"><ArtView art={card} small /></span></span>)}</span>}
    </span>
    </WordsProvider>
  ),
  };
}
