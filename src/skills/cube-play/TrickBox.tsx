import { ArrowRight, Check, RotateCcw, RotateCw } from "lucide-react";
import { UIModal } from "../../components/ui";
import { colours } from "./cube";
import { TOGETHER_RING } from "../kit";
import { STAGES, cardFor, type Puzzle } from "./internal/tricks";
import { describeMove } from "./internal/notation";
import { stageCopy } from "./internal/stages";
import { tCube } from "./internal/i18n";

/** One turn as a picture: the face's colour and the same arrow as its button. */
function Turn({ move, times = 1, state }: { move: number; times?: number; state?: "done" | "next" }) {
  const Arrow = move > 0 ? RotateCw : RotateCcw;
  return <span role="img" aria-label={describeMove(move)} data-state={state} className="cube-turn-chip" style={{ background: colours[Math.abs(move) - 1] }}>
    <Arrow size={16} strokeWidth={3} aria-hidden="true"/>{times > 1 && <b>×{times}</b>}
  </span>;
}

/** A part's turns, with a double turn drawn once. `at` is how many of them are done. */
function Turns({ moves, at }: { moves: number[]; at?: number }) {
  const chips: { move: number; times: number; from: number }[] = [];
  moves.forEach((move, i) => {
    const last = chips[chips.length - 1];
    if (last?.move === move) last.times++;
    else chips.push({ move, times: 1, from: i });
  });
  return <>{chips.map(({ move, times, from }) => <Turn key={from} move={move} times={times}
    state={at === undefined ? undefined : at >= from + times ? "done" : at >= from ? "next" : undefined}/>)}</>;
}

type Trick = Pick<Puzzle, "parts" | "partOf"> & Partial<Pick<Puzzle, "moves" | "showMix">>;

/**
 * The trick, above the cube.
 *
 * `full`: the words and the turns. `parts`: only the names of the parts, so the
 * child remembers the turns. A long trick shows the turns of one part at a time.
 * The mixing turns of a "work backwards" cube always show, because without them
 * there is nothing to work back from.
 */
export function TrickBox({ puzzle, title, tip, show, done, aligned }: {
  puzzle: Trick; title?: string; tip?: string; show: "full" | "parts" | "none"; done: number; aligned: boolean;
}) {
  const { parts, partOf, moves = [], showMix } = puzzle;
  const now = aligned ? partOf[done] : undefined;
  let first = done;
  while (now !== undefined && first > 0 && partOf[first - 1] === now) first--;
  const turns = parts.flatMap((p) => p.moves).length;
  const long = turns > 6;
  const left = moves.length - done;
  if (show === "none" && !showMix) return null;
  return <div className="cube-trick" data-tall={turns > 4 && show === "full"}>
    {title && <h3>{title}</h3>}
    {show === "full" && tip && <p>{tip}</p>}
    {showMix && <ol aria-label={tCube("trick.mixed")}>
      {moves.map((m, i) => <li key={i} data-done={aligned && i >= left}
        className={show !== "none" && aligned && i === left - 1 ? TOGETHER_RING : ""}>
        <Turn move={m}/>{aligned && i >= left && <Check size={14} aria-hidden="true"/>}
      </li>)}
    </ol>}
    {!showMix && show !== "none" && parts.length > 0 && <ol aria-label={tCube("trick.parts")}>
      {parts.map((p, i) => <li key={i} className={now === i ? TOGETHER_RING : ""} aria-current={now === i ? "step" : undefined}>
        {i > 0 && <ArrowRight className="cube-trick-next" size={14} aria-hidden="true"/>}
        <span>{tCube(`trick.part.${p.name}`)}</span>
        {show === "full" && (!long || i === (now ?? 0)) && <Turns moves={p.moves} at={now === i ? done - first : undefined}/>}
      </li>)}
    </ol>}
  </div>;
}
/** Every trick in the order a whole cube needs them, opened at the one to do now. */
export function TrickCard({ stage, close }: { stage: number; close(): void }) {
  return <UIModal isOpen title={tCube("card.title")} onClose={close} maxWidth="max-w-md" tone="plain">
    <div className="cube-card">
      {STAGES.map((id, i) => {
        const copy = stageCopy(i);
        return <details key={id} open={i === stage}>
          <summary><b>{i + 1}</b><span>{copy.title}</span>{i < stage && <Check size={18} aria-label={tCube("card.done")}/>}</summary>
          <p>{copy.look}</p>
          <p>{copy.tip}</p>
          {cardFor(i).map(({ parts }, n) => <ol key={n}>
            {parts.map((p, j) => <li key={j}><span>{tCube(`trick.part.${p.name}`)}</span><Turns moves={p.moves}/></li>)}
          </ol>)}
          {i === 1 && <p className="cube-card-flip">{tCube("card.flip")}</p>}
        </details>;
      })}
    </div>
  </UIModal>;
}
