import type { ReactNode } from "react";
import { Package, RotateCcw, Undo2 } from "lucide-react";
import { GlassButton } from "./GlassButton";

/** A thing to move: its name, and a picture of it when the place has one (small children find a picture faster than a word). */
type Item = { id: string; label: string; picture?: ReactNode };

/** A picture button: the picture above its name. Things in the box have a dashed edge. */
function Tile({ item, chosen, boxed, onChoose }: { item: Item; chosen: boolean; boxed?: boolean; onChoose(id: string): void }) {
  return (
    <button type="button" aria-pressed={chosen} onClick={() => onChoose(item.id)}
      className={`flex w-[72px] shrink-0 flex-col items-center gap-0.5 rounded-2xl px-1 pb-1 pt-1.5 koda-press ${chosen ? "bg-violet-700 text-white shadow-md" : "koda-glass-chip text-slate-800"} ${boxed ? "border-2 border-dashed border-violet-400/70" : ""}`}>
      <span className="grid h-10 w-10 place-items-center" aria-hidden="true">{item.picture}</span>
      <span className="line-clamp-2 w-full text-center text-[11px] font-bold leading-tight">{item.label}</span>
    </button>
  );
}

/**
 * With pictures, one scrolling row keeps the floor in view: the room's things,
 * a box sign, then what is in the box. The group names stay for screen readers.
 */
function PictureRow({ pieces, piecesLabel, stored, storedLabel, chosen, onChoose }: { pieces: readonly Item[]; piecesLabel: string; stored: readonly Item[]; storedLabel: string; chosen: string | null; onChoose(id: string): void }) {
  return (
    <div className="mt-2 flex items-stretch gap-1.5 overflow-x-auto pb-0.5">
      <span className="sr-only">{piecesLabel}</span>
      {pieces.map((item) => <Tile key={item.id} item={item} chosen={chosen === item.id} onChoose={onChoose} />)}
      {stored.length ? (
        <>
          <span className="flex shrink-0 flex-col items-center justify-center gap-0.5 px-1 text-violet-700" title={storedLabel}>
            <Package className="h-5 w-5" aria-hidden="true" />
            <span className="sr-only">{storedLabel}</span>
          </span>
          {stored.map((item) => <Tile key={item.id} item={item} boxed chosen={chosen === item.id} onChoose={onChoose} />)}
        </>
      ) : null}
    </div>
  );
}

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
      {!chosen && [...pieces, ...stored].some((item) => item.picture) ? (
        <PictureRow pieces={pieces} piecesLabel={piecesLabel} stored={stored} storedLabel={storedLabel} chosen={chosen} onChoose={onChoose} />
      ) : (
        <>
          {!chosen && <Row title={piecesLabel} items={pieces} chosen={chosen} onChoose={onChoose} />}
          {!chosen && <Row title={storedLabel} items={stored} chosen={chosen} onChoose={onChoose} />}
        </>
      )}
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
