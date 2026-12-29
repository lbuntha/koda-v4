import React from "react";
import { ArtView, said } from "../boards/art";
import { CheckButton, Press, QUIET } from "../boards/buttons";
import { Picture } from "../../kit/early/Picture";
import { MOVES, ready } from "../internal/answers";
import { nameOf, type Art } from "../internal/question";
import { tx } from "../internal/i18n";
import type { ReplyProps } from "./types";

const RIGHT = "!border-emerald-500 !opacity-100";
/** What a screen reader calls a card. */
const labelOf = (art: Art, at: number) => (art.is === "words" || art.is === "moment" ? said(art.line) : art.is === "text" ? nameOf(art) : tx("card", { n: at + 1 }));
const long = (art: Art) => art.is === "text" && art.text.length > 7;

/** Tap one. */
export const Choose: React.FC<ReplyProps<"choose">> = ({ reply: { options, right, wide }, live, shaking, solved, choose }) => {
  const columns = wide || options.some(long) ? "grid-cols-1" : options.length > 3 ? "grid-cols-5" : options.length === 2 ? "grid-cols-2" : "grid-cols-3";
  return (
    <div className={`grid gap-2 ${columns}`}>
      {options.map((art, i) => (
        <Press key={i} name={`choice-${i}`} label={labelOf(art, i)} onClick={() => choose(i)} disabled={!live} shaking={shaking}
          className={`grid min-h-16 min-w-0 place-items-center p-1.5 ${QUIET} ${solved && i === right ? RIGHT : ""}`}>
          <ArtView art={art} small />
        </Press>
      ))}
    </div>
  );
};

/** Tap the cards in order; tap a placed one to take it back. */
export const Order: React.FC<ReplyProps<"order">> = ({ reply, made, live, shaking, solved, move, check }) => {
  const { cards, shown } = reply, columns = cards.length > 3 ? "grid-cols-4" : "grid-cols-3";
  return (
    <div className="flex flex-col gap-3">
      <div className={`grid gap-2 ${columns}`}>
        {cards.map((_, place) => {
          const card = made.list[place], filled = card !== undefined;
          return (
            <Press key={place} name={`place-${place}`} label={filled ? labelOf(cards[card], shown.indexOf(card)) : tx("spot", { n: place + 1 })} onClick={() => move(MOVES.unplace(card))} disabled={!live || !filled}
              className={`relative grid min-h-24 min-w-0 place-items-center border-4 border-dashed p-1.5 ${solved ? "border-emerald-500" : "border-violet-400"} bg-surface`}>
              <span className="absolute left-2 top-0.5 text-sm font-bold text-violet-700 dark:text-violet-300">{place + 1}</span>
              {filled && <ArtView art={cards[card]} small />}
            </Press>
          );
        })}
      </div>
      <div className={`grid gap-2 ${columns}`}>
        {shown.map((card, i) => {
          const used = made.list.includes(card);
          return (
            <Press key={card} name={`card-${card}`} label={labelOf(cards[card], i)} onClick={() => move(MOVES.place(card))} disabled={!live || used}
              className={`grid min-h-24 min-w-0 place-items-center p-1.5 ${QUIET} ${used ? "invisible" : ""}`}>
              <ArtView art={cards[card]} small />
            </Press>
          );
        })}
      </div>
      <div className="flex"><CheckButton onClick={check} disabled={!live || !ready(reply, made)} shaking={shaking} /></div>
    </div>
  );
};

/** One card is held at a time; tap the box it belongs in. A card in a box can be picked up again. */
export const Sort: React.FC<ReplyProps<"sort">> = ({ reply, made, live, shaking, solved, move, check }) => {
  const { bins, cards } = reply;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-h-24 flex-wrap justify-center gap-2">
        {cards.map(({ art }, i) => made.list[i] < 0 && (
          <Press key={i} name={`card-${i}`} label={labelOf(art, i)} onClick={() => move(MOVES.hold(i))} disabled={!live}
            className={`grid min-h-20 min-w-20 place-items-center border-4 bg-surface p-1 ${i === made.held ? "border-violet-600" : "border-line"}`}>
            <ArtView art={art} small />
          </Press>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {bins.map(({ line, picture }, bin) => (
          <div key={bin} className={`relative min-h-40 rounded-3xl border-4 p-2 ${solved ? "border-emerald-500" : "border-sky-300 dark:border-sky-700"} bg-sky-50 dark:bg-sky-950/40`}>
            <button type="button" data-early={`bin-${bin}`} aria-label={said(line)} onClick={() => move(MOVES.drop(bin))} disabled={!live || made.held < 0}
              className="absolute inset-0 rounded-3xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600" />
            <span className="pointer-events-none flex items-center justify-center gap-1 text-center text-base font-bold text-ink">
              {picture && <Picture name={picture} className="size-9 object-contain" />}{said(line)}
            </span>
            <div className="pointer-events-none relative flex flex-wrap justify-center gap-1 pt-1">
              {cards.map(({ art }, i) => made.list[i] === bin && (
                <Press key={i} name={`card-${i}`} label={labelOf(art, i)} onClick={() => move(MOVES.hold(i))} disabled={!live} className="pointer-events-auto grid place-items-center rounded-xl p-0.5">
                  <ArtView art={art} small />
                </Press>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex"><CheckButton onClick={check} disabled={!live || !ready(reply, made)} shaking={shaking} /></div>
    </div>
  );
};

/** Find every one that fits. */
export const FindAll: React.FC<ReplyProps<"all">> = ({ reply, made, live, shaking, solved, move, check }) => (
  <div className="flex flex-col gap-3">
    <div className="grid grid-cols-3 gap-2">
      {reply.cards.map((art, i) => {
        const on = made.list.includes(i);
        return (
          <Press key={i} name={`card-${i}`} label={labelOf(art, i)} pressed={on} onClick={() => move(MOVES.toggle(i))} disabled={!live}
            className={`grid min-h-24 place-items-center border-4 p-1 ${on ? (solved ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40" : "border-violet-600 bg-violet-50 dark:bg-violet-950/40") : "border-line bg-surface"}`}>
            <ArtView art={art} small />
          </Press>
        );
      })}
    </div>
    <div className="flex"><CheckButton onClick={check} disabled={!live || !ready(reply, made)} shaking={shaking} /></div>
  </div>
);
