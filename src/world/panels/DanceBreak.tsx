import { useEffect, useRef, useState, type ComponentType } from "react";
import { ArrowUpFromLine, ChevronsUp, Hand, PartyPopper, Pointer, RotateCcw, RotateCw, Smile } from "lucide-react";
import { formatNumber, useT } from "../../lib/i18n";
import type { MascotState } from "../../lib/kodaFace";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { SHOW_MS, danceRound, type DanceMove, type DanceStyle } from "../../skills/kit/world3d/activities/dance";

const PICTURE: Record<DanceMove, ComponentType<{ className?: string }>> = {
  jump: ArrowUpFromLine,
  wave: Hand,
  spin: RotateCw,
  stretch: ChevronsUp,
  cheer: PartyPopper,
  nod: Smile,
  point: Pointer,
};

/**
 * One dance break: Koda shows a move (the 3D Koda does it, the picture and
 * words say it), the child does it for real and taps "I did it!". After the
 * last move Koda cheers and offers Today's plan. Nothing here can be wrong.
 */
export function DanceBreak({ style, onDance, onPose, onDone, onPlan }: {
  style: DanceStyle;
  onDance(move: DanceMove): void;
  onPose(pose: MascotState): void;
  /** The whole dance was done (a break was taken). */
  onDone(): void;
  onPlan?(): void;
}) {
  const { t, language } = useT();
  const [moves, setMoves] = useState(() => danceRound(style));
  const [index, setIndex] = useState(0);
  /** Counts each showing, so "Show me again" plays the same move once more. */
  const [shown, setShown] = useState(0);
  const [watching, setWatching] = useState(true);
  const finished = index >= moves.length;
  const move = moves[index];
  /* The room hands new callbacks on every redraw: only a new move or a replay may start a show. */
  const calls = useRef({ onDance, onPose, onDone });
  calls.current = { onDance, onPose, onDone };

  useEffect(() => {
    if (!move) return;
    setWatching(true);
    calls.current.onDance(move);
    const timer = window.setTimeout(() => setWatching(false), SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [move, index, shown]);

  useEffect(() => {
    if (!finished) return;
    calls.current.onPose("celebrating");
    calls.current.onDone();
  }, [finished]);

  const again = () => {
    setMoves(danceRound(style));
    setIndex(0);
    setShown((n) => n + 1);
  };

  if (finished) {
    return (
      <div className="flex flex-col items-center gap-4 py-2 text-center">
        <span className="grid size-20 place-items-center rounded-full bg-violet-100 text-violet-700"><PartyPopper className="size-10" aria-hidden /></span>
        <p role="status" className="text-lg font-extrabold text-slate-900">{t("world.dance.done")}</p>
        <div className="flex w-full flex-col gap-2">
          {onPlan && <GlassButton primary wide big onClick={onPlan}>{t("world.dance.plan")}</GlassButton>}
          <GlassButton wide primary={!onPlan} icon={<RotateCcw className="size-4" aria-hidden />} onClick={again}>{t("world.dance.again")}</GlassButton>
        </div>
      </div>
    );
  }

  const Picture = PICTURE[move];
  /* Compact on purpose: the 3D Koda above is the real picture, so the panel must not hide Koda. */
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <span key={`${index}-${shown}`} className="koda-thought grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-[0_6px_16px_rgba(109,40,217,0.35)]">
          <Picture className="size-8" aria-hidden />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <p role="status" aria-live="polite" className="text-xl font-extrabold leading-tight text-slate-900">{t(`world.dance.move.${move}`)}</p>
          <div className="flex items-center gap-1.5" role="img" aria-label={t("world.dance.step", { n: formatNumber(index + 1, language), total: formatNumber(moves.length, language) })}>
            {moves.map((_, i) => (
              <span key={i} className={`h-2 rounded-full transition-all ${i < index ? "w-2 bg-emerald-500" : i === index ? "w-6 bg-violet-600" : "w-2 bg-violet-900/15"}`} />
            ))}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <GlassButton aria-label={t("world.dance.showAgain")} title={t("world.dance.showAgain")} className="!px-0 size-12 shrink-0" disabled={watching} onClick={() => setShown((n) => n + 1)}>
          <RotateCcw className="size-5" aria-hidden />
        </GlassButton>
        <GlassButton primary wide big className="flex-1" disabled={watching} onClick={() => setIndex((i) => i + 1)}>{t("world.dance.did")}</GlassButton>
      </div>
    </div>
  );
}
