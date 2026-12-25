import React from "react";
import { motion } from "motion/react";
import type { TranslateVars } from "../../../lib/i18n";
import { SPRING } from "../motion";
import { TOGETHER_RING, TOGETHER_WAITING } from "../round/TogetherCue";
import { keepsBack, reached, type Walk } from "./walk";

interface SceneProps<K extends Walk["kind"]> {
  walk: Extract<Walk, { kind: K }>;
  /** Steps already tapped. */
  made: number;
  words: (key: string, vars?: TranslateVars) => string;
  onTap: () => void;
}

const VIOLET = "border-violet-400 bg-violet-500/12 text-violet-700 dark:text-violet-400";
const EMERALD = "border-emerald-400 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400";
const BUTTON = `min-h-14 rounded-2xl bg-violet-600 px-5 py-2 text-lg font-black text-white ${TOGETHER_RING}`;

/** Rows stay one line on a phone, so a row of twelve is drawn smaller. */
const Counters: React.FC<{ count: number; look: "plate" | "row"; widest: number }> = ({ count, look, widest }) => {
  const size = widest > 9 ? "h-4 w-4" : widest > 6 ? "h-5 w-5" : "h-6 w-6";
  const columns = look === "row" ? Math.max(1, widest) : Math.min(5, Math.max(2, Math.ceil(Math.sqrt(widest))));
  return <span className="grid w-fit gap-1" style={{ gridTemplateColumns: `repeat(${columns}, auto)` }}>
    {Array.from({ length: count }, (_, i) => <span key={i} className={`${size} bg-sky-500 ${look === "row" ? "rounded-md" : "rounded-full"}`} />)}
  </span>;
};

const frame = (look: "plate" | "row") => look === "row"
  ? "flex min-h-12 items-center gap-3 rounded-2xl border-2 px-2 py-1"
  : "flex min-h-16 min-w-16 flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-2";
const layout = (look: "plate" | "row") => look === "row" ? "mx-auto flex w-fit flex-col gap-1.5" : "flex flex-wrap justify-center gap-2.5";

const GroupScene: React.FC<SceneProps<"groups">> = ({ walk, made, words, onTap }) => {
  const widest = Math.max(...walk.sizes);
  return <div className={layout(walk.look)}>
    {walk.sizes.map((size, i) => {
      const body = <>
        <Counters count={size} look={walk.look} widest={widest} />
        <span className="min-w-8 text-lg font-black tabular-nums">{i < made ? (keepsBack(walk, i + 1) ? "?" : reached(walk, i + 1)) : ""}</span>
      </>;
      return i === made
        ? <button key={i} type="button" onClick={onTap} aria-label={words("walk.group", { n: i + 1 })} className={`${frame(walk.look)} border-line bg-surface ${TOGETHER_RING}`}>{body}</button>
        : <span key={i} className={`${frame(walk.look)} ${i < made ? VIOLET : `border-line bg-surface ${TOGETHER_WAITING}`}`}>{body}</span>;
    })}
  </div>;
};

const FillScene: React.FC<SceneProps<"fill">> = ({ walk, made, words, onTap }) => {
  const plates = walk.frames[made];
  const left = walk.total - plates.reduce((sum, n) => sum + n, 0);
  const widest = Math.max(1, ...walk.frames[walk.frames.length - 1]);
  return <div className="space-y-4">
    <div className="mx-auto flex min-h-12 max-w-xs flex-wrap items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line p-2">
      {left > 0 ? Array.from({ length: left }, (_, i) => <span key={i} className={`${walk.total > 40 ? "h-3 w-3" : "h-4 w-4"} rounded-full bg-violet-500`} />)
        : <span className="text-lg font-black text-ink">0</span>}
    </div>
    <div className={layout(walk.look)}>
      {plates.map((count, i) => <motion.span key={i} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.enter}
        className={`${frame(walk.look)} ${VIOLET}`}><Counters count={count} look={walk.look} widest={widest} /></motion.span>)}
    </div>
    {made < walk.frames.length - 1 && <button type="button" onClick={onTap} className={BUTTON}>{words(walk.move, { n: walk.look === "row" || walk.move === "walk.pack" ? widest : 1 })}</button>}
  </div>;
};

const signed = (jump: number) => `${jump < 0 ? "−" : "+"} ${Math.abs(jump)}`;

/** The line reads as a row of landings, so twelve hops still fit a phone. */
const LineScene: React.FC<SceneProps<"line">> = ({ walk, made, words, onTap }) => {
  const stop = "grid min-h-12 min-w-12 place-items-center rounded-2xl border-2 px-2 text-xl font-black tabular-nums";
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      <span className={`${stop} ${VIOLET}`}>{walk.from}</span>
      {walk.jumps.slice(0, made).map((jump, i) => <motion.span key={i} className="flex items-center gap-1.5"
        initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.enter}>
        <span aria-hidden="true" className="text-base font-black text-sky-700 dark:text-sky-400">{jump < 0 ? "↶" : "↷"}</span>
        <span className={`${stop} ${EMERALD}`}>{keepsBack(walk, i + 1) ? "?" : reached(walk, i + 1)}</span>
      </motion.span>)}
    </div>
    {made < walk.jumps.length && <button type="button" onClick={onTap} className={BUTTON}
      aria-label={words(walk.jumps[made] < 0 ? "walk.hopBack" : "walk.hopOn", { n: Math.abs(walk.jumps[made]) })}>{signed(walk.jumps[made])}</button>}
  </div>;
};

const CardScene: React.FC<SceneProps<"cards">> = ({ walk, made, words, onTap }) => (
  <div className="mx-auto flex max-w-sm flex-col gap-2.5">
    {walk.cards.map((card, i) => i === made
      ? <button key={i} type="button" onClick={onTap} className={BUTTON}>{words("walk.next")}</button>
      : i < made
        ? <motion.span key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.enter}
          className={`grid min-h-14 place-items-center whitespace-pre-line rounded-2xl border-2 px-3 py-1 text-xl font-black tabular-nums ${VIOLET}`}>{card}</motion.span>
        : <span key={i} aria-hidden="true" className={`min-h-14 rounded-2xl border-2 border-dashed border-line ${TOGETHER_WAITING}`} />)}
  </div>
);

export const WalkScene: React.FC<SceneProps<Walk["kind"]>> = ({ walk, ...rest }) => {
  switch (walk.kind) {
    case "groups": return <GroupScene walk={walk} {...rest} />;
    case "fill": return <FillScene walk={walk} {...rest} />;
    case "line": return <LineScene walk={walk} {...rest} />;
    case "cards": return <CardScene walk={walk} {...rest} />;
  }
};
