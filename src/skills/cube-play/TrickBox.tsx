import { ArrowRight, Check, RotateCcw, RotateCw } from "lucide-react";
import { colours } from "./cube";
import { TOGETHER_RING } from "../kit";
import type { Puzzle } from "./internal/tricks";
import { describeMove } from "./internal/notation";
import { tCube } from "./internal/i18n";

/** One turn as a picture: the face's colour and the same arrow as its button. */
function Turn({ move, times = 1 }: { move: number; times?: number }) {
  const Arrow = move > 0 ? RotateCw : RotateCcw;
  return <span role="img" aria-label={describeMove(move)} className="cube-turn-chip" style={{ background: colours[Math.abs(move) - 1] }}>
    <Arrow size={16} strokeWidth={3} aria-hidden="true"/>{times > 1 && <b>×{times}</b>}
  </span>;
}

/**
 * The trick, above the cube.
 *
 * `full`: the words and every turn. `parts`: only the names of the parts, so
 * the child remembers the turns. The mixing turns of a "work backwards" cube
 * always show, because without them there is nothing to work back from.
 */
export function TrickBox({ puzzle, tip, show, done, aligned }: {
  puzzle: Puzzle; tip?: string; show: "full" | "parts" | "none"; done: number; aligned: boolean;
}) {
  const { parts, partOf, moves, showMix } = puzzle;
  const now = aligned ? partOf[done] : undefined;
  const left = moves.length - done;
  if (show === "none" && !showMix) return null;
  return <div className="cube-trick">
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
        {show === "full" && <Turn move={p.moves[0]} times={p.moves.length}/>}
      </li>)}
    </ol>}
  </div>;
}
/** The name of the part this turn belongs to, for the guide's line. */
export const partLabel = (puzzle: Puzzle, turnAt: number) => {
  const p = puzzle.parts[puzzle.partOf[turnAt]];
  return p && tCube(`trick.part.${p.name}`);
};
