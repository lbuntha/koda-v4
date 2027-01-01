import React from "react";
import { Press, QUIET } from "../../early";
import { ArtView } from "../art";
import { MOVES } from "../answers";
import { nameOf, type Art } from "../question";
import { inWords } from "../numerals";
import { kt, useSaid, type Say } from "../words";
import { edge, TRAY } from "./parts";
import type { ReplyProps } from "./types";

/** What a screen reader calls a card: its words, and never which one is right. */
const labelOf = (said: Say, art: Art, at: number) => (art.is === "words" ? said(art.line) : art.is === "text" ? nameOf(art) : art.is === "numeral" ? inWords(art.n) : art.is === "cards" && art.cards[0].label ? art.cards[0].label : kt("card", { n: at + 1 }));
const long = (said: Say, art: Art) => (art.is === "text" && art.text.length > 7) || (art.is === "words" && said(art.line).length > 14) || art.is === "numeral" || art.is === "sum" || art.is === "tape" || art.is === "tiles" || art.is === "groups";

/** Tap one. */
export const Choose: React.FC<ReplyProps<"choose">> = ({ reply: { options, right, wide }, live, shaking, solved, choose }) => {
  const said = useSaid();
  const columns = wide || options.some((o) => long(said, o) && o.is !== "sum") ? "grid-cols-1" : options.length === 2 ? "grid-cols-2" : options.length === 4 ? "grid-cols-2" : "grid-cols-3";
  return (
    <div className={`grid w-full gap-2 ${columns}`}>
      {options.map((art, i) => (
        <Press key={i} name={`choice-${i}`} label={labelOf(said, art, i)} onClick={() => choose(i)} disabled={!live} shaking={shaking}
          className={`grid min-h-16 min-w-0 place-items-center p-2 ${QUIET} ${solved && i === right ? "!border-emerald-500 !opacity-100" : ""}`}>
          <ArtView art={art} small />
        </Press>
      ))}
    </div>
  );
};

/** Tap the cards in order; tap a placed one to take it back. */
export const Order: React.FC<ReplyProps<"order">> = ({ reply: { cards, shown }, made, live, solved, move }) => {
  const said = useSaid();
  const columns = { gridTemplateColumns: `repeat(${cards[0].is === "words" ? 2 : cards.length}, minmax(0, 1fr))` }, tall = cards[0].is === "cards" ? "min-h-24" : "min-h-16";
  return (
    <div className="flex w-full flex-col gap-3">
      <div className="grid gap-1.5" style={columns}>
        {cards.map((_, place) => {
          const card = made.list[place], filled = card !== undefined;
          return (
            <Press key={place} name={`place-${place}`} label={filled ? labelOf(said, cards[card], shown.indexOf(card)) : kt("spot", { n: place + 1 })} onClick={() => move(MOVES.unplace(card))} disabled={!live || !filled}
              className={`relative grid ${tall} min-w-0 place-items-center border-4 border-dashed px-0.5 pb-1 pt-4 ${solved ? "border-emerald-500" : "border-violet-400"} bg-surface`}>
              <span className="absolute left-1.5 top-0 text-sm font-bold text-violet-700 dark:text-violet-300">{place + 1}</span>
              {filled && <ArtView art={cards[card]} small />}
            </Press>
          );
        })}
      </div>
      <div className="grid gap-1.5" style={columns}>
        {shown.map((card, i) => {
          const used = made.list.includes(card);
          return (
            <Press key={card} name={`card-${card}`} label={labelOf(said, cards[card], i)} onClick={() => move(MOVES.place(card))} disabled={!live || used}
              className={`grid ${tall} min-w-0 place-items-center px-0.5 ${QUIET} ${used ? "invisible" : ""}`}>
              <ArtView art={cards[card]} small />
            </Press>
          );
        })}
      </div>
    </div>
  );
};

/** One card is held at a time; tap the box it belongs in. A card in a box can be picked up again. */
export const Sort: React.FC<ReplyProps<"sort">> = ({ reply: { bins, cards }, made, live, solved, move }) => {
  const said = useSaid();
  return (
  <div className="flex w-full flex-col gap-3">
    <div className="flex min-h-20 flex-wrap justify-center gap-2">
      {cards.map(({ art }, i) => made.list[i] < 0 && (
        <Press key={i} name={`card-${i}`} label={labelOf(said, art, i)} onClick={() => move(MOVES.hold(i))} disabled={!live}
          className={`grid min-h-16 min-w-16 place-items-center border-4 bg-surface p-1 ${i === made.held ? "border-violet-600" : "border-line"}`}>
          <ArtView art={art} small />
        </Press>
      ))}
    </div>
    <div className={`grid gap-2 ${bins.length > 2 ? "grid-cols-3" : "grid-cols-2"}`}>
      {bins.map((line, bin) => (
        <div key={bin} className={`relative min-h-36 rounded-3xl border-4 p-1.5 ${solved ? "border-emerald-500" : "border-sky-300 dark:border-sky-700"} bg-sky-50 dark:bg-sky-950/40`}>
          <button type="button" data-early={`bin-${bin}`} aria-label={said(line)} onClick={() => move(MOVES.drop(bin))} disabled={!live || made.held < 0}
            className="absolute inset-0 rounded-3xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600" />
          <span className="pointer-events-none flex min-h-10 items-center justify-center text-center text-base font-bold leading-snug text-ink">{said(line)}</span>
          <div className="pointer-events-none relative flex flex-wrap justify-center gap-1 pt-1">
            {cards.map(({ art }, i) => made.list[i] === bin && (
              <Press key={i} name={`card-${i}`} label={labelOf(said, art, i)} onClick={() => move(MOVES.hold(i))} disabled={!live} className="pointer-events-auto grid min-w-12 place-items-center rounded-xl p-0.5">
                <ArtView art={art} small />
              </Press>
            ))}
          </div>
        </div>
      ))}
    </div>
  </div>
  );
};

/** Made from parts: tap one in every row. */
export const PartsBuilder: React.FC<ReplyProps<"parts">> = ({ reply: { rows, checks }, made, live, solved, move }) => {
  const said = useSaid();
  return (
    <ol className="flex w-full flex-col gap-2">
      {checks && <li className="min-h-14 rounded-2xl bg-white px-3 py-2 text-lg font-bold leading-snug text-slate-900" aria-live="polite" data-written="">{rows.map(({ options }, i) => (made.list[i] < 0 ? "____" : said(options[made.list[i]]))).join(" ")}</li>}
      {rows.map(({ about, options }, row) => (
        <li key={row} className={`${TRAY} ${edge(solved)} flex flex-col gap-1.5 !p-2`}>
          {about && <span className="px-1 text-sm font-bold text-body">{said(about)}</span>}
          <span className={`grid gap-1.5 ${options.every((o) => said(o).length < 15) ? "auto-cols-fr grid-flow-col" : "grid-cols-1"}`}>
            {options.map((line, i) => {
              const on = made.list[row] === i;
              return <Press key={i} name={`part-${row}-${i}`} pressed={on} onClick={() => move(MOVES.part(row, i))} disabled={!live} className={`border-[3px] px-2 py-1.5 text-base font-bold leading-snug ${on ? (solved ? "border-emerald-500 bg-emerald-50 text-emerald-900" : "border-violet-600 bg-violet-50 text-violet-900") : "border-line bg-surface text-ink"}`}>{said(line)}</Press>;
            })}
          </span>
        </li>
      ))}
      {checks && <li className="rounded-2xl bg-violet-50 p-3 text-base font-bold text-violet-950 dark:bg-violet-950 dark:text-violet-50">{kt("checkMine")}<ul className="list-disc pl-5 font-semibold">{checks.map((c, i) => <li key={i}>{said(c)}</li>)}</ul></li>}
    </ol>
  );
};

/** Word tiles, some of them not needed. */
export const Tiles: React.FC<ReplyProps<"tiles">> = ({ reply: { tiles }, made, live, solved, move }) => (
  <div className="flex w-full flex-col gap-3">
    <div className={`${TRAY} ${edge(solved)} flex min-h-20 flex-wrap items-center justify-center gap-2`}>
      {made.list.map((i) => <Press key={i} name={`put-${i}`} label={tiles[i]} onClick={() => move(MOVES.unplace(i))} disabled={!live} className="border-2 border-violet-600 bg-surface px-3 text-xl font-bold leading-relaxed text-ink">{tiles[i]}</Press>)}
    </div>
    <div className="flex flex-wrap justify-center gap-2">
      {tiles.map((word, i) => <Press key={i} name={`tile-${i}`} onClick={() => move(MOVES.place(i))} disabled={!live || made.list.includes(i)} className={`px-3 text-xl font-bold leading-relaxed ${QUIET} ${made.list.includes(i) ? "invisible" : ""}`}>{word}</Press>)}
    </div>
  </div>
);

/** Pick so many of them; tap again to put one back. The total is the child's to work out. */
export const Pick: React.FC<ReplyProps<"pick">> = ({ reply: { items, count }, made, live, solved, move }) => (
  <div className={`grid w-full gap-2 ${items.length > 4 ? "grid-cols-3" : "grid-cols-2"}`}>
    {items.map(({ name, label }, i) => {
      const on = made.list.includes(i);
      return (
        <Press key={i} name={`pick-${i}`} label={label} pressed={on} onClick={() => move(MOVES.pick(i, count))} disabled={!live}
          className={`grid min-h-16 min-w-0 place-items-center border-4 px-1 py-2 ${on ? (solved ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950" : "border-violet-600 bg-violet-50 dark:bg-violet-950") : "border-line bg-surface"}`}>
          <ArtView art={{ is: "cards", cards: [{ name, label }] }} small />
        </Press>
      );
    })}
  </div>
);
