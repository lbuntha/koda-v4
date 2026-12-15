import { RotateCcw, Undo2 } from "lucide-react";
import { GlassButton } from "./GlassButton";

type Item = { id: string; label: string };

/** A row of big name buttons: easier to hit than a small piece across the room. */
function Row({ title, items, chosen, onChoose }: { title: string; items: readonly Item[]; chosen: string | null; onChoose(id: string): void }) {
  if (!items.length) return null;
  return (
    <div className="mt-2">
      <p className="px-1 text-xs font-bold text-slate-700">{title}</p>
      <div className="mt-1 flex gap-1.5 overflow-x-auto pb-0.5">
        {items.map((item) => (
          <button key={item.id} type="button" aria-pressed={chosen === item.id} onClick={() => onChoose(item.id)}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-bold koda-press ${chosen === item.id ? "bg-violet-700 text-white shadow-md" : "koda-glass-chip text-slate-800"}`}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * The bar at the foot of the scene while a child arranges a room: what to do
 * next ("Tap something to move", "Moving: Bed, tap a glowing place"), the
 * pieces in the room and the ones put away as big name buttons (tap one, or the
 * piece itself), Undo and Start again, "Put in the box" for the chosen piece
 * when it may go, and Done. Frosted glass, small, so Koda and the room stay in
 * view. Labels come from the page (any language).
 */
export function ArrangeBar({ hint, pieces = [], piecesLabel = "", stored = [], storedLabel, chosen = null, onChoose, putAwayLabel, onPutAway, undoLabel = "", onUndo, resetLabel = "", onReset, otherLabel = "", doneLabel, onDone, leaving = false }: {
  hint: string;
  /** The pieces in the room that may move. */
  pieces?: readonly Item[];
  piecesLabel?: string;
  /** Things the child has that are not in the room. */
  stored?: readonly Item[];
  storedLabel: string;
  /** The piece chosen now (stored or in the room). */
  chosen?: string | null;
  onChoose(id: string): void;
  putAwayLabel: string;
  /** Given: the chosen piece may be put away. */
  onPutAway?: () => void;
  undoLabel?: string;
  /** Given: there is a move to take back. */
  onUndo?: () => void;
  resetLabel?: string;
  /** Given: the room has changed since moving began; puts it all back. */
  onReset?: () => void;
  /** With a piece chosen: the button that lets it go, to choose another. */
  otherLabel?: string;
  doneLabel: string;
  onDone(): void;
  leaving?: boolean;
}) {
  return (
    <section aria-hidden={leaving || undefined} aria-label={hint} className={`${leaving ? "koda-pop-out" : "koda-thought"} koda-glass absolute inset-x-3 z-20 mx-auto max-w-md rounded-[1.75rem] p-3`}
      style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
      <p role="status" className="px-1 text-center text-base font-black leading-snug text-ink">{hint}</p>
      {/* A piece chosen: just what to do next, so more of the room (and its glowing places) shows. */}
      {!chosen && <Row title={piecesLabel} items={pieces} chosen={chosen} onChoose={onChoose} />}
      {!chosen && <Row title={storedLabel} items={stored} chosen={chosen} onChoose={onChoose} />}
      <div className="mt-2.5 flex flex-wrap justify-center gap-2">
        {chosen ? (
          <>
            {otherLabel && <GlassButton onClick={() => onChoose(chosen)}>{otherLabel}</GlassButton>}
            {onPutAway && <GlassButton onClick={onPutAway}>{putAwayLabel}</GlassButton>}
          </>
        ) : (
          <>
            {onUndo && <GlassButton icon={<Undo2 />} onClick={onUndo}>{undoLabel}</GlassButton>}
            {onReset && <GlassButton icon={<RotateCcw />} onClick={onReset}>{resetLabel}</GlassButton>}
          </>
        )}
        <GlassButton primary onClick={onDone} className="px-6">{doneLabel}</GlassButton>
      </div>
    </section>
  );
}
