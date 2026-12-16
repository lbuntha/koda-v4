import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { FlipHorizontal2, RotateCw, Undo2 } from "lucide-react";
import { BOARD_SIZE, PIECES, boardWindow, bounds, canPlace, coverage, isConnected, polygonFor, sameCoverage, snapPlacement, type Placement, type Point, type Puzzle } from "../internal/geometry";
import { PieceArt, points } from "./PieceArt";
import "./tangram.css";

const toolClass = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-1.5 py-1.5 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-violet-500 disabled:opacity-40";

function inBoard(value: number) {
  return Math.max(0, Math.min(BOARD_SIZE - 1, value));
}

type Drag = {
  pointer: number;
  origin: Point;
  placement: Placement;
  started: boolean;
};

export function TangramBoard({ puzzle, guided, tutorial, dragEnabled = true, locked, placed, starterPieces, startTurns, snapReach = 1.1, offerHintAfter, hint, onMiss, onPlace, onUndo, onReset, onFinish, translate: t }: {
  puzzle: Puzzle;
  guided: boolean;
  tutorial: boolean;
  dragEnabled?: boolean;
  starterPieces: number;
  /** Seeded starting turns for tray pieces; unturned when absent. */
  startTurns?: Record<number, number>;
  /** Board units a drop may land from a spot that fits (the Snap help setting). */
  snapReach?: number;
  /** Seconds without progress before "Stuck? Tap Hint" shows; never when absent. */
  offerHintAfter?: number;
  locked: boolean;
  placed: Placement[];
  hint?: { pose: Placement; piece: number; showSlot: boolean };
  onMiss?(): void;
  onPlace(placement: Placement): void;
  onUndo(): void;
  onReset(): void;
  onFinish(): void;
  translate(key: string, vars?: Record<string, string | number>): string;
}) {
  const pieceName = (piece: number) => t(`pieces.${PIECES[piece].name}`);
  const [pose, setPose] = useState<Placement | null>(null);
  const [message, setMessage] = useState("");
  /* The last thing that happened to the held piece, replayed as a short motion. */
  const [cue, setCue] = useState<{ kind: "turn" | "flip" | "nudge"; n: number }>();
  const play = (kind: "turn" | "flip" | "nudge") => setCue((last) => ({ kind, n: (last?.n ?? 0) + 1 }));
  /* "Stuck? Tap Hint" after a quiet spell. Any move, turn or placement starts the wait again. */
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    setStuck(false);
    if (!offerHintAfter || locked) return;
    const timer = window.setTimeout(() => setStuck(true), offerHintAfter * 1000);
    return () => window.clearTimeout(timer);
  }, [offerHintAfter, locked, placed.length, pose, cue]);
  const board = useRef<HTMLButtonElement>(null);
  const activeDrag = useRef<Drag | null>(null);
  const stopDrag = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stopDrag.current?.(), []);
  const suppressClick = useRef(false);
  const [dragPreview, setDragPreview] = useState<{ x: number; y: number; scale: number }>();
  const pattern = useId();
  const frame = boardWindow(puzzle);
  const free = puzzle.solution.length === 0;
  const next = tutorial ? puzzle.solution.find((_, index) => !placed.some((p) => sameCoverage(coverage(polygonFor(p)), puzzle.slots[index]))) : undefined;
  const nextPiece = next && puzzle.pieces.find((piece) => PIECES[piece].shape === PIECES[next.piece].shape && !placed.some((p) => p.piece === piece));
  const guideTurn = next && pose && pose.turns !== next.turns;
  const guide = next && (pose
    ? guideTurn ? t("guideTurn") : t("guidePlace")
    : nextPiece !== undefined ? t("guidePick", { piece: pieceName(nextPiece) }) : undefined);

  function startPose(piece: number): Placement {
    const { left, right, top, bottom } = bounds(puzzle.outline);
    const turns = startTurns?.[piece] ?? 0;
    const shape = bounds(polygonFor({ piece, x: 0, y: 0, turns, flipped: false }));
    return { piece, x: Math.floor((left + right - shape.right) / 2), y: Math.floor((top + bottom - shape.bottom) / 2), turns, flipped: false };
  }

  function choose(piece: number, focusBoard: boolean) {
    setPose(startPose(piece));
    setMessage("");
    if (focusBoard) board.current?.focus();
  }

  function place(placement: Placement | undefined) {
    if (!placement) {
      onMiss?.();
      setMessage(t("trySpot"));
      play("nudge");
      return;
    }
    setPose(null);
    setMessage("");
    onPlace(placement);
  }

  function handleBoardClick(event: MouseEvent<HTMLButtonElement>) {
    if (!pose || locked) return;
    if (event.detail === 0) {
      place(canPlace(puzzle, pose, placed, guided) ? pose : undefined);
      return;
    }
    const point = boardPoint(event.clientX, event.clientY);
    if (!point) return;
    const snapped = snapPlacement(puzzle, pose, point, placed, guided, snapReach);
    place(snapped);
    if (!snapped) setPose(around(pose, point));
  }

  function boardPoint(x: number, y: number): Point | undefined {
    const rect = board.current?.getBoundingClientRect();
    if (!rect?.width || !rect.height || x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return;
    return [frame.x + (x - rect.left) * frame.size / rect.width, frame.y + (y - rect.top) * frame.size / rect.height];
  }

  function around(placement: Placement, point: Point): Placement {
    const { right, bottom } = bounds(polygonFor({ ...placement, x: 0, y: 0 }));
    return { ...placement, x: inBoard(Math.round(point[0] - right / 2)), y: inBoard(Math.round(point[1] - bottom / 2)) };
  }

  function beginDrag(event: ReactPointerEvent<HTMLButtonElement>, piece: number) {
    if (!dragEnabled || locked || event.button !== 0 || activeDrag.current) return;
    suppressClick.current = false;
    activeDrag.current = {
      pointer: event.pointerId,
      origin: [event.clientX, event.clientY],
      placement: pose?.piece === piece ? pose : startPose(piece),
      started: false,
    };
    const up = (event: PointerEvent) => endDrag(event, true);
    const cancel = (event: PointerEvent) => endDrag(event, false);
    const blur = () => {
      stopDrag.current?.();
      setDragPreview(undefined);
    };
    window.addEventListener("pointermove", followDrag);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", blur);
    stopDrag.current = () => {
      activeDrag.current = null;
      stopDrag.current = undefined;
      window.removeEventListener("pointermove", followDrag);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", blur);
    };
  }

  function followDrag(event: PointerEvent) {
    const drag = activeDrag.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    if (!drag.started && Math.hypot(event.clientX - drag.origin[0], event.clientY - drag.origin[1]) < 7) return;
    if (!drag.started) setMessage("");
    drag.started = true;
    const point = boardPoint(event.clientX, event.clientY);
    setDragPreview(point ? undefined : {
      x: event.clientX, y: event.clientY,
      scale: (board.current?.getBoundingClientRect().width || 200) / frame.size,
    });
    setPose(point ? snapPlacement(puzzle, drag.placement, point, placed, guided, snapReach) ?? around(drag.placement, point) : drag.placement);
  }

  function endDrag(event: PointerEvent, commit: boolean) {
    const drag = activeDrag.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    stopDrag.current?.();
    if (!drag.started) return;
    suppressClick.current = true;
    setDragPreview(undefined);
    if (!commit || locked) return;
    const point = boardPoint(event.clientX, event.clientY);
    if (!point) return;
    const snapped = snapPlacement(puzzle, drag.placement, point, placed, guided, snapReach);
    if (!snapped) setPose(around(drag.placement, point));
    place(snapped);
  }

  function move(event: KeyboardEvent<HTMLButtonElement>) {
    if (!pose || locked) return;
    if (event.key === "Escape") {
      setPose(null);
      setMessage("");
      return;
    }
    const direction: Record<string, Point> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const delta = direction[event.key];
    if (!delta) return;
    event.preventDefault();
    setPose({ ...pose, x: inBoard(pose.x + delta[0]), y: inBoard(pose.y + delta[1]) });
    setMessage("");
  }

  const showGuideSlot = next && pose && !guideTurn;
  const targetSlot = showGuideSlot ? next : hint?.showSlot ? hint.pose : undefined;
  const floating = dragPreview && pose ? polygonFor({ ...pose, x: 0, y: 0 }) : undefined;
  const ready = pose && canPlace(puzzle, pose, placed, guided);
  const remaining = puzzle.pieces.length - placed.length;
  const solved = locked && remaining === 0;

  return (
    <div className="tangram-layout mx-auto w-full max-w-3xl">
      <div className="tangram-layout__grid grid min-w-0 gap-3">
        <button
          ref={board}
          type="button"
          aria-label={t("board")}
          aria-describedby="tangram-instructions tangram-keyboard tangram-status"
          disabled={locked}
          onClick={handleBoardClick}
          onKeyDown={move}
          className="tangram-board relative mx-auto aspect-square touch-manipulation overflow-hidden rounded-2xl bg-surface text-ink ring-1 ring-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500"
        >
          <svg aria-hidden="true" viewBox={`${frame.x} ${frame.y} ${frame.size} ${frame.size}`} className="pointer-events-none absolute inset-0 h-full w-full">
            <defs>
              <pattern id={pattern} width="1" height="1" patternUnits="userSpaceOnUse">
                <circle cx=".5" cy=".5" r=".032" fill="currentColor" opacity=".2" />
              </pattern>
            </defs>
            <rect width={BOARD_SIZE} height={BOARD_SIZE} fill="currentColor" opacity=".025" />
            <rect width={BOARD_SIZE} height={BOARD_SIZE} fill={`url(#${pattern})`} />
            {!free && <polygon points={points(puzzle.outline)} fill="currentColor" fillOpacity={guided ? ".07" : ".16"}
              stroke="currentColor" strokeOpacity=".47" strokeWidth=".055" strokeLinejoin="round" />}
            {solved && !free && <polygon className="tangram-solved-glow" points={points(puzzle.outline)} fill="none"
              stroke="#8b5cf6" strokeWidth=".16" strokeLinejoin="round" />}
            {guided && puzzle.solution.map((slot) => (
              <polygon key={slot.piece} points={points(polygonFor(slot))} fill="none" stroke="currentColor"
                strokeOpacity=".34" strokeWidth=".038" strokeLinejoin="round" />
            ))}
            {targetSlot && (
              <polygon className="tangram-hint-slot" points={points(polygonFor(targetSlot))} fill="#8b5cf6" fillOpacity=".18"
                stroke="#8b5cf6" strokeWidth=".075" strokeDasharray=".16 .11" strokeLinejoin="round" />
            )}
            {hint?.showSlot && !pose && (
              <g key={`${hint.pose.x}-${hint.pose.y}-${hint.piece}`} className="tangram-hint-preview" opacity=".48">
                <PieceArt piece={hint.piece} polygon={polygonFor(hint.pose)} preview />
              </g>
            )}
            {placed.map((placement, index) => (
              <g key={placement.piece} className={solved ? "tangram-piece-cheer" : "tangram-piece-settled"}
                style={{ "--tangram-i": index } as CSSProperties}>
                <PieceArt piece={placement.piece} polygon={polygonFor(placement)} />
              </g>
            ))}
            {pose && !dragPreview && (
              <g opacity={ready ? ".9" : ".48"}>
                <g key={cue?.n ?? 0} className={cue ? `tangram-${cue.kind}` : undefined}>
                  <PieceArt piece={pose.piece} polygon={polygonFor(pose)} preview />
                </g>
              </g>
            )}
          </svg>
        </button>

        <div className="min-w-0 space-y-2.5">
          <p id="tangram-instructions" className={tutorial ? "sr-only" : "text-center text-sm text-ink"}>{t(dragEnabled ? "controls" : "tapControls")}</p>
          <p id="tangram-keyboard" className="sr-only">{t("keyboardControls")}</p>
          {tutorial && <p role="status" className="rounded-xl bg-violet-500/10 px-3 py-2 text-center text-sm font-semibold text-ink">
            {guide ?? t("allFit")}
          </p>}
          <div role="group" aria-label={t("tray")} className={`tangram-tray gap-1 ${puzzle.pieces.length === PIECES.length ? "tangram-tray--full" : ""}`}>
            {puzzle.pieces.map((index) => {
              const piece = PIECES[index];
              const used = placed.some((placement) => placement.piece === index);
              const selected = pose?.piece === index;
              const preview = polygonFor({ piece: index, x: 0, y: 0, turns: selected ? pose.turns : startTurns?.[index] ?? 0, flipped: selected ? pose.flipped : false });
              const { right, bottom } = bounds(preview);
              const centered = preview.map(([x, y]): Point => [x + (5 - right) / 2, y + (5 - bottom) / 2]);
              const art = (
                <svg aria-hidden="true" viewBox="0 0 5 5" className="pointer-events-none absolute inset-0 h-full w-full">
                  <PieceArt piece={index} polygon={centered} />
                </svg>
              );
              return used ? (
                <span key={piece.name} aria-hidden="true" className="relative min-h-11 rounded-lg border border-dashed border-line opacity-25">{art}</span>
              ) : (
                <button key={piece.name} type="button" aria-label={pieceName(index)} aria-pressed={selected} disabled={locked}
                  onClick={(event) => {
                    if (event.detail !== 0 && suppressClick.current) {
                      suppressClick.current = false;
                      return;
                    }
                    choose(index, event.detail === 0);
                  }}
                  onPointerDown={(event) => beginDrag(event, index)}
                  className={`relative min-h-11 rounded-lg border bg-surface focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-violet-500 ${dragEnabled ? "cursor-grab touch-none active:cursor-grabbing" : "touch-manipulation"} ${selected || (nextPiece === index && !pose) || hint?.piece === index ? "border-violet-500 ring-2 ring-violet-500" : "border-line"}`}>
                  {art}
                </button>
              );
            })}
          </div>
          <div className={`grid gap-1.5 ${tutorial ? "grid-cols-3" : "grid-cols-4"}`}>
            <button type="button" className={`${toolClass}${guideTurn ? " ring-2 ring-violet-500" : ""}`} disabled={!pose || locked} onClick={() => {
              if (!pose) return;
              setPose({ ...pose, turns: (pose.turns + 1) % 4 });
              setMessage("");
              play("turn");
            }}><RotateCw size={16} aria-hidden="true" />{t("rotate")}</button>
            {!tutorial && <button type="button" className={toolClass} disabled={pose?.piece !== 6 || locked} onClick={() => {
              if (!pose) return;
              setPose({ ...pose, flipped: !pose.flipped });
              setMessage("");
              play("flip");
            }}><FlipHorizontal2 size={16} aria-hidden="true" />{t("flip")}</button>}
            <button type="button" className={toolClass} disabled={placed.length <= starterPieces || locked} onClick={() => {
              onUndo();
              setPose(null);
              setMessage("");
            }}><Undo2 size={16} aria-hidden="true" />{t("undo")}</button>
            <button type="button" className={toolClass} disabled={(placed.length <= starterPieces && !pose) || locked} onClick={() => {
              onReset();
              setPose(null);
              setMessage("");
            }}>{t("reset")}</button>
            {free && <button type="button" className={`col-span-full ${toolClass}`} disabled={remaining > 0 || locked} onClick={() => {
              if (isConnected(placed)) onFinish();
              else setMessage(t("connectPieces"));
            }}>{t("checkBuild")}</button>}
          </div>
          <div id="tangram-status" role="status" className="min-h-10 text-center text-sm text-ink">
            {message || (stuck ? <span className="tangram-stuck font-semibold">{t("stuck")}</span> : pose
              ? <>
                <span aria-hidden="true">{t(ready ? "fits" : "notYet")}</span>
                <span className="sr-only">{t(ready ? "ready" : "position", { piece: pieceName(pose.piece), x: pose.x + 1, y: pose.y + 1, angle: pose.turns * 90 })}</span>
              </>
              : t("piecesLeft", { count: remaining, total: puzzle.pieces.length }))}
          </div>
        </div>
      </div>
      {floating && dragPreview && pose && (() => {
        const { right, bottom } = bounds(floating);
        const width = (right + .2) * dragPreview.scale;
        const height = (bottom + .2) * dragPreview.scale;
        return (
          <svg aria-hidden="true" className="pointer-events-none fixed z-50"
            viewBox={`-.1 -.1 ${right + .2} ${bottom + .2}`}
            style={{ left: dragPreview.x - width / 2, top: dragPreview.y - height / 2, width, height }}>
            <PieceArt piece={pose.piece} polygon={floating} preview />
          </svg>
        );
      })()}
    </div>
  );
}
