import { useEffect, useState } from "react";
import { ArrowUpFromLine, Footprints, Hand, Rabbit, RotateCcw } from "lucide-react";
import { useT } from "../lib/i18n";
import { UIButton } from "./ui";

const MOVES = { walk: Footprints, run: Rabbit, jump: ArrowUpFromLine, wave: Hand };
export type KodaMove = keyof typeof MOVES;
const choices = Object.keys(MOVES) as KodaMove[];

function sequence(length: number) {
  const list: KodaMove[] = [];
  while (list.length < length) {
    const next = choices.filter(move => move !== list.at(-1));
    list.push(next[Math.floor(Math.random() * next.length)]);
  }
  return list;
}

/** One round. The caption doubles as the demonstration for reduced motion and non-WebGL devices. */
export function CopyKoda({ length, onMove, onAnswer, solved }: {
  length: number;
  onMove: (move: KodaMove | null) => void;
  onAnswer: (correct: boolean) => void;
  solved: boolean;
}) {
  const { t } = useT();
  const label = (key: string) => t(`app.kodaAvatar.activities.${key}`);
  const [moves] = useState(() => sequence(length));
  const [step, setStep] = useState(-1);
  const [matched, setMatched] = useState(0);
  const [miss, setMiss] = useState(false);
  const current = moves[step];
  const ready = step === length && !solved;
  useEffect(() => {
    if (!current) return;
    onMove(current);
    const timer = window.setTimeout(() => setStep(s => s + 1), 1450);
    return () => {
      window.clearTimeout(timer);
      onMove(null);
    };
  }, [current, onMove]);

  const play = () => {
    setMatched(0);
    setMiss(false);
    setStep(0);
  };
  const Cue = current && MOVES[current];
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p role="status" className="flex items-center gap-2 text-sm font-semibold">
        {current ? <><Cue aria-hidden className="size-5 text-violet-600" />{label(current)}</>
          : step < 0 ? label("watch") : solved ? label("correct") : label(miss ? "moveRetry" : "copyQuestion")}
      </p>
      {!current && !solved && <UIButton variant={step < 0 ? "primary" : "secondary"} size="sm" onClick={play}
        icon={step < 0 ? undefined : <RotateCcw />}>{label(step < 0 ? "start" : "replay")}</UIButton>}
    </div>
    <div className="flex justify-center gap-2">
      {moves.map((move, i) => {
        const Icon = MOVES[move];
        const shown = i === step || i < matched;
        return <span key={i} className={`grid size-10 place-items-center rounded-xl border-2 ${i < matched ? "border-emerald-500 bg-emerald-50 text-emerald-800" : i === step ? "border-violet-600 bg-violet-600 text-white" : "border-line bg-surface text-muted"}`}>
          {shown ? <Icon aria-label={label(move)} className="size-5" /> : "?"}
        </span>;
      })}
    </div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {choices.map(move => {
        const Icon = MOVES[move];
        return <button type="button" key={move} disabled={!ready}
          className="grid min-h-16 justify-items-center gap-1 rounded-xl border-2 border-line bg-surface p-2 text-sm font-semibold enabled:hover:border-violet-500 disabled:opacity-50"
          onClick={() => {
            if (moves[matched] !== move) {
              setMiss(true);
              onAnswer(false);
              return;
            }
            setMiss(false);
            setMatched(matched + 1);
            if (matched + 1 === length) onAnswer(true);
          }}>
          <Icon aria-hidden className="size-5 text-violet-600" />{label(move)}
        </button>;
      })}
    </div>
  </>;
}
