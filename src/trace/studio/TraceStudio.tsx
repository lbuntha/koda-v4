/**
 * Trace Studio — where an admin makes trace items: set the guide (a typed
 * letter or a book-page picture), build the strokes in order with the stroke
 * tools, set the writing steps, and test-write every step. Drafts live on this
 * device until Phase 3 adds publishing. See docs/TRACE_STUDIO_BUILD_PLAN.md.
 *
 * Three places: the first page (StudioHome), one set (SetPage), and here the
 * editor for one letter or picture, with its whole set in a strip on top.
 * In the editor: named tools on the left, the page in the middle, and on the
 * right Strokes, Practice and Details. Under the page, what is still missing.
 */

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertCircle,
  BringToFront,
  ChevronsDown,
  ChevronsUp,
  SendToBack,
  Scaling,
  Scissors,
  MoveVertical,
  MoveHorizontal,
  Maximize,
  AlignCenter,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Circle,
  Copy,
  CopyPlus,
  Diamond,
  FlipHorizontal2,
  FlipVertical2,
  Group as Group2,
  Hand,
  Hash,
  Eye,
  EyeOff,
  Link2,
  Magnet,
  MapPin,
  Minus,
  Palette,
  PenLine,
  MousePointer2,
  Pencil,
  Play,
  Plus,
  Shapes,
  Spline,
  Square,
  Trash2,
  Ungroup,
  Unlink,
  Upload,
  Wand2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  RotateCw,
} from "lucide-react";
import { themeSystem } from "../../lib/themeSystem";
import { VoiceRecord } from "./VoiceRecord";
import { useT } from "../../lib/i18n";
import { UIBadge, UIButton, UIMenu, UIMenuItem, UIMenuLabel, UIStepper, UITabs } from "../../components/ui";
import type { FitHow } from "../geometry/edit";
import {
  addLoop,
  bendSegment,
  blendAll,
  connectToPrevious,
  fitStroke,
  strokeBox,
  transformStroke,
  deleteNode,
  splitStrokeAt,
  mirrorStroke,
  moveNode,
  reverseStroke,
  setNodeType,
  simplifyStroke,
  straighten,
} from "../geometry/edit";
import type { Activity, NodeType, Sensitivity, StepId, Stroke, StrokeShape, TraceItem, TraceKind, TraceLook, Zone } from "../geometry/types";
import { activityOf, hasArt, linesOf, modeOf } from "../geometry/types";
import { PaintSteps } from "./PaintSteps";
import { fittedPixels, loadImage, pictureFrom, pictureWalls, smoothLines } from "../paint/picture";
import { PaintPicture } from "./PaintPicture";
import { PaintPublish } from "./PaintPublish";
import { ColorPlayer } from "../paint/ColorPlayer";
import type { StepPlan } from "../progress/ladder";
import { defaultPlan } from "../progress/ladder";
import { TracePlayer } from "../player/TracePlayer";
import { badge } from "../player/render";
import { allPass, runChecks } from "./checks";
import { autoTest, looksRight, needsAutoTest, testFault, verdict } from "./autoTest";
import { WrittenOrder } from "./LetterCheck";
import { StrokeClipboard, pasteStrokes } from "./clipboard";
import { FilmStrip } from "./FilmStrip";
import { issuesOf } from "./issues";
import { SetPage, type SetView } from "./SetPage";
import { nameOf, standingOf } from "./standing";
import { StudioHome, type HomeTab, type SetRef } from "./StudioHome";
import { AutoStrokesButton } from "./AutoStrokesPanel";
import { expandGroups, groupStrokes, mirrorSelection, remapGroups, ungroupStrokes } from "./groups";
import type { TraceDraft } from "./drafts";
import { TraceDrafts, blankItem, newDraft, strokesPrint } from "./drafts";
import type { Primitive } from "./primitives";
import { PRIMITIVES, makePrimitive } from "./primitives";
import type { Restack } from "../geometry/layers";
import { canFill, restack } from "../geometry/layers";
import { MIN_TOLERANCE_WIDTH } from "../score/tolerance";
import { isPartByPart, partIndexes } from "../geometry/parts";
import { leavesPage, trimToPage } from "../geometry/trim";
import { STYLE_PRESETS, STYLE_PRESETS_ORDER, applyPreset, presetOf } from "./presets";
import type { Background } from "../paint/backgrounds";
import { BACKGROUNDS } from "../paint/backgrounds";
import type { EditMode, Magic, PenSize, View } from "./StrokeEditor";
import { FULL_VIEW, MAX_VIEW, PEN_WIDTHS, StrokeEditor, dotRadius, zoomView } from "./StrokeEditor";
import { Field, Group, IconButton, IconSegment, LabelButton, RailButton, Section, ShapeIcon, Slider, SubSection, TextSegment, UndoRedo, inputCls, railPopover } from "./ui";

const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const ALL_STEPS: StepId[] = ["watch", "big", "guided", "faded", "copy", "memory"];
const KINDS: TraceKind[] = ["letter", "mark", "numeral", "word", "line", "drawing"];
const SHAPES: StrokeShape[] = ["line", "curve", "hook", "loop", "dot", "free"];
const GRIDS: TraceItem["grid"][] = ["4x3-moeys", "3x3", "baseline-4-lines", "dots", "none"];
const ZONES: Zone[] = ["above", "below", "left", "right", "around"];

/** `rail`: shown in the rail. Checkpoints are under "More for this stroke"; the hand appears when the page is zoomed in. */
const TOOLS: { mode: EditMode; key: string; icon: React.ReactNode; rail?: true }[] = [
  { mode: "adjust", key: "V", icon: <MousePointer2 className="h-5 w-5" />, rail: true },
  { mode: "pen", key: "P", icon: <Pencil className="h-5 w-5" />, rail: true },
  { mode: "add", key: "A", icon: <Plus className="h-5 w-5" />, rail: true },
  { mode: "pin", key: "K", icon: <MapPin className="h-5 w-5" /> },
  { mode: "cut", key: "C", icon: <Scissors className="h-5 w-5" />, rail: true },
  { mode: "hand", key: "H", icon: <Hand className="h-5 w-5" /> },
];

/** State kept in this browser (an author's own preference); falls back quietly when storage is unavailable. */
function useStoredState<T extends string>(key: string, fallback: T, valid: (v: string) => v is T): [T, (next: T | ((v: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const v = localStorage.getItem(key);
      return v !== null && valid(v) ? v : fallback;
    } catch {
      return fallback;
    }
  });
  const set = (next: T | ((v: T) => T)) =>
    setValue((cur) => {
      const v = typeof next === "function" ? next(cur) : next;
      try {
        localStorage.setItem(key, v);
      } catch {
        /* remembered for this visit only */
      }
      return v;
    });
  return [value, set];
}

const renumber = (strokes: Stroke[]) => strokes.map((s, i) => ({ ...s, order: i + 1, join: i === 0 ? ("lift" as const) : s.join }));

/* ================================================================= list */

function BandPicker({value,change}:{value:"A"|"B"|"C";change:(b:"A"|"B"|"C")=>void}) {
  const {t}=useT();
  return <div className="mb-3 flex flex-wrap items-center gap-2">
    <span className="text-sm font-bold text-ink">{t("artFlow.preview")}</span>
    {(["A","B","C"] as const).map((band,i)=><UIButton key={band} size="sm" aria-pressed={value===band}
      variant={value===band?"primary":"secondary"} onClick={()=>change(band)}>{["4–6","7–9","10+"][i]}</UIButton>)}
  </div>;
}

type Place = { at: "home" } | { at: "set"; id: string; start?: SetView } | { at: "item"; id: string; set: SetRef | null };

export function TraceStudio() {
  const [place, setPlace] = useState<Place>({ at: "home" });
  const [tab, setTab] = useState<HomeTab>("all");
  useEffect(() => {
    void TraceDrafts.pull();
  }, []);
  const go = (next: Place) => {
    setPlace(next);
    window.scrollTo?.(0, 0);
  };
  const openItem = (id: string, set: SetRef | null) => go({ at: "item", id, set });

  if (place.at === "item") {
    const { id, set } = place;
    const back = () => go(set ? { at: "set", id: set.id } : { at: "home" });
    return <DraftEditor key={id} id={id} set={set} onClose={back} onGo={(next) => openItem(next, set)} />;
  }
  if (place.at === "set") return <SetPage key={place.id} id={place.id} start={place.start} onBack={() => go({ at: "home" })} onOpenItem={openItem} />;
  return (
    <StudioHome
      tab={tab}
      onTab={setTab}
      kinds={KINDS}
      onOpen={(id) => go({ at: "set", id })}
      onStep={(set, step) => {
        // Straight to the work: the letters to look at, or the first one to draw or fix.
        if (step.do === "draw" || step.do === "fix") {
          const drafts = set.itemIds.flatMap((i) => TraceDrafts.get(i) ?? []);
          const first = drafts.find((d) => standingOf(d, issuesOf(d)) === step.do);
          if (first) return openItem(first.item.id, set);
        }
        go({ at: "set", id: set.id, start: step.do === "look" ? "check" : step.do === "ages" ? "details" : "items" });
      }}
      onOpenItem={openItem}
      onNewItem={() => {
        const d = newDraft(blankItem(uid("t-")));
        TraceDrafts.save(d);
        openItem(d.item.id, null);
      }}
    />
  );
}

/* =============================================================== editor */

/** A colouring item adds "picture"; its "shape" view (extra lines) opens from the Picture tab. */
type Tab = "picture" | "shape" | "steps" | "colour" | "details" | "publish";
/** A colouring item is made in this order; the stepper and Back/Next walk it. */
const COLOR_FLOW = ["picture", "steps", "details", "publish"] as const;

function DraftEditor({ id, set, onClose, onGo }: { id: string; set: SetRef | null; onClose(): void; onGo(id: string): void }) {
  const { t } = useT();
  useSyncExternalStore(TraceDrafts.subscribe, TraceDrafts.version);
  const [draft, setDraft] = useState<TraceDraft>(() => TraceDrafts.get(id) ?? newDraft(blankItem(uid("t-"))));
  const [past, setPast] = useState<TraceItem[]>([]);
  const [future, setFuture] = useState<TraceItem[]>([]);
  const [tab, setTab] = useState<Tab>(() => (TraceDrafts.get(id)?.item.activity === "color" ? "picture" : "shape"));
  const [mode, setMode] = useState<EditMode>("adjust");
  const [magic, setMagic] = useState<Magic>({ snap: true, autoConnect: true, gridOnly: false });
  const [showCps, setShowCps] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  /** The pen for new strokes, and whether every stroke shows its number: the author's own setup, kept on this device. */
  const [penSize, setPenSize] = useStoredState<PenSize>("koda_trace_studio_pen", "medium", (v): v is PenSize => v === "fine" || v === "medium" || v === "bold");
  const [showNumbers, setShowNumbers] = useStoredState<"on" | "off">("koda_trace_studio_numbers", "on", (v): v is "on" | "off" => v === "on" || v === "off");
  const penWidth = PEN_WIDTHS[penSize];
  const [view, setView] = useState<View>(FULL_VIEW);
  const [selection, setSelection] = useState<number[]>([]);
  // One stroke selected = edit its points; several = act on them together.
  const sel = selection.length === 1 ? selection[0] : null;
  const byParts = isPartByPart(draft.item);
  /** Strokes drawn past the page's edge (fine while designing; a child sees only the page). */
  const offPage = useMemo(() => draft.item.strokes.flatMap((st, i) => (leavesPage(st) ? [i] : [])), [draft.item.strokes]);
  const [selNode, setSelNode] = useState<number | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [watching, setWatching] = useState(false);
  const [testing, setTesting] = useState<StepId | null>(null);
  const item = draft.item;

  // Autosave, a moment after the last edit. An edit still waiting is saved at once when the author
  // leaves the item or closes the page, so the last change before leaving is never lost.
  const pendingRef = useRef<TraceDraft | null>(null);
  useEffect(() => {
    pendingRef.current = draft;
    const h = window.setTimeout(() => {
      pendingRef.current = null;
      setSaveFailed(!TraceDrafts.save(draft));
    }, 350);
    return () => window.clearTimeout(h);
  }, [draft]);
  // Steps with no test on these strokes are test-written by the Studio, once the author's hand has rested.
  useEffect(() => {
    if (!needsAutoTest(draft)) return;
    let live = true;
    const h = window.setTimeout(() => {
      void autoTest(draft, [], () => !live).then((tests) => {
        if (live && tests) setDraft((d) => (d.item === draft.item && d.plan === draft.plan ? { ...d, tests } : d));
      });
    }, 900);
    return () => {
      live = false;
      window.clearTimeout(h);
    };
  }, [draft]);
  useEffect(() => {
    const flush = () => {
      if (pendingRef.current) TraceDrafts.save(pendingRef.current);
      pendingRef.current = null;
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const setItem = useCallback((next: TraceItem) => setDraft((d) => ({ ...d, item: next })), []);
  const itemRef = useRef(item);
  itemRef.current = item;
  const begin = useCallback(() => {
    setPast((p) => [...p.slice(-100), itemRef.current]);
    setFuture([]);
  }, []);
  const edit = (next: TraceItem) => {
    begin();
    setItem(next);
  };
  const setStrokes = useCallback((strokes: Stroke[]) => setItem({ ...itemRef.current, strokes: renumber(strokes) }), [setItem]);
  const editStroke = (fn: (s: Stroke) => Stroke) => {
    if (sel === null) return;
    edit({ ...item, strokes: renumber(item.strokes.map((s, i) => (i === sel ? fn(s) : s))) });
  };
  const undo = () => {
    const prev = past[past.length - 1];
    if (!prev) return;
    setPast(past.slice(0, -1));
    setFuture([item, ...future]);
    setItem(prev);
  };
  const redo = () => {
    const next = future[0];
    if (!next) return;
    setFuture(future.slice(1));
    setPast([...past, item]);
    setItem(next);
  };
  const history = { undo, redo, canUndo: past.length > 0, canRedo: future.length > 0 };
  const select = (s: number | null, n: number | null = null) => {
    setSelection(s === null ? [] : [s]);
    setSelNode(n);
  };
  /** Cut the selected stroke at the selected point: the rest becomes the next stroke, pen lifted. */
  const splitHere = () => {
    if (sel === null || selNode === null) return;
    const parts = splitStrokeAt(item.strokes[sel], selNode, uid("s"));
    if (!parts) return;
    edit({ ...item, strokes: renumber([...item.strokes.slice(0, sel), ...parts, ...item.strokes.slice(sel + 1)]) });
    select(parts.length === 2 ? sel + 1 : sel);
  };
  const selectMany = (indexes: number[]) => {
    setSelection([...new Set(indexes)].sort((a, b) => a - b));
    setSelNode(null);
  };
  /** Cut every stroke at the page's edge: the parts past it go, each part on the page stays a stroke. */
  const trimPage = () => {
    edit({ ...item, strokes: renumber(trimToPage(item.strokes, () => uid("s"))) });
    select(null);
  };
  const removeStroke = (i: number) => removeMany([i]);
  const removeMany = (indexes: number[]) => {
    const gone = new Set(indexes);
    edit({ ...item, strokes: renumber(item.strokes.filter((_, k) => !gone.has(k))) });
    select(null);
  };
  const group = () => {
    if (selection.length < 2) return;
    edit({ ...item, strokes: groupStrokes(item.strokes, selection, uid("g")) });
  };
  const ungroup = () => {
    if (selection.length === 0) return;
    edit({ ...item, strokes: ungroupStrokes(item.strokes, selection) });
  };
  const moveMany = (dx: number, dy: number) =>
    edit({ ...item, strokes: item.strokes.map((s, i) => (selection.includes(i) ? transformStroke(s, 1, 1, { x: 0, y: 0 }, dx, dy) : s)) });
  const duplicateMany = () => {
    if (selection.length === 0) return;
    const added = remapGroups(pasteStrokes(selection.map((i) => item.strokes[i]), item.strokes, () => uid("s")), () => uid("g"));
    edit({ ...item, strokes: renumber([...item.strokes, ...added]) });
    selectMany(added.map((_, k) => item.strokes.length + k));
  };
  const moveStroke = (i: number, dir: -1 | 1) => swapStrokes(i, i + dir);
  /** Trade two strokes' places in the order — 3 becomes 1 and 1 becomes 3; the rest stay put. */
  const swapStrokes = (i: number, j: number) => {
    if (i === j || j < 0 || j >= item.strokes.length) return;
    const next = [...item.strokes];
    [next[i], next[j]] = [next[j], next[i]];
    edit({ ...item, strokes: renumber(next) });
    select(j);
  };
  const [clipCount, setClipCount] = useState(() => StrokeClipboard.read().length);
  /** Copy the selection, or every stroke when nothing is selected. */
  const copy = (cut = false) => {
    const strokes = selection.length > 0 ? selection.map((i) => item.strokes[i]) : item.strokes;
    if (strokes.length === 0) return;
    StrokeClipboard.copy(strokes);
    setClipCount(strokes.length);
    if (cut && selection.length > 0) removeMany(selection);
  };
  const paste = () => {
    const copied = StrokeClipboard.read();
    if (copied.length === 0) return;
    const added = remapGroups(pasteStrokes(copied, item.strokes, () => uid("s")), () => uid("g"));
    edit({ ...item, strokes: renumber([...item.strokes, ...added]) });
    selectMany(added.map((_, k) => item.strokes.length + k));
    setMode("adjust");
  };

  const addPrimitive = (p: Primitive) => {
    const made = makePrimitive(p, uid("s"), item.strokes.length + 1);
    // Drawn with the chosen pen: a fine pen makes a fine shape.
    const sized = { ...made, width: penWidth, ...(made.shape === "dot" ? { radius: dotRadius(penWidth) } : {}) };
    edit({ ...item, strokes: renumber([...item.strokes, sized]) });
    select(item.strokes.length);
    setMode("adjust");
  };

  // Keyboard shortcuts.
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement;
    if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) return;
    const key = e.key.toLowerCase();
    // Undo works wherever the item is edited on a canvas: strokes, and a colouring item's picture and steps.
    if ((e.metaKey || e.ctrlKey) && key === "z" && (tab === "shape" || tab === "picture" || (tab === "steps" && activity === "color"))) {
      e.preventDefault();
      return e.shiftKey ? redo() : undo();
    }
    if (tab !== "shape") return;
    if ((e.metaKey || e.ctrlKey) && key === "g") {
      e.preventDefault();
      return e.shiftKey ? ungroup() : group();
    }
    if ((e.metaKey || e.ctrlKey) && (e.key === "]" || e.key === "[" || e.code === "BracketRight" || e.code === "BracketLeft") && selection.length > 0) {
      e.preventDefault();
      const up = e.code === "BracketRight" || e.key === "]";
      const how: Restack = e.shiftKey ? (up ? "front" : "back") : up ? "forward" : "backward";
      return edit({ ...item, strokes: restack(item.strokes, selection, how) });
    }
    if ((e.metaKey || e.ctrlKey) && key === "a") {
      e.preventDefault();
      return selectMany(item.strokes.map((_, i) => i));
    }
    if ((e.metaKey || e.ctrlKey) && (key === "c" || key === "x" || key === "v" || key === "d")) {
      // Leave the page's own copy alone when text is selected.
      if (key !== "v" && window.getSelection()?.toString()) return;
      e.preventDefault();
      if (key === "c") return copy();
      if (key === "x") return copy(true);
      if (key === "d") return duplicateMany();
      return paste();
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tool = TOOLS.find((x) => x.key.toLowerCase() === key);
    if (tool) return setMode(tool.mode);
    if (key === "x") return splitHere();
    if (key === "=" || key === "+") return setView((v) => zoomView(v, 1.25));
    if (key === "-") return setView((v) => zoomView(v, 0.8));
    if (key === "0") return setView(FULL_VIEW);
    if (key === "escape") return select(null);
    if (key === "g") return setShowGrid((v) => !v);
    if (key === "[" || key === "]") {
      if (item.strokes.length === 0) return;
      const n = item.strokes.length;
      return select(sel === null ? 0 : (sel + (key === "]" ? 1 : n - 1)) % n);
    }
    const step = e.shiftKey ? 10 : 1;
    const d = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] }[key];
    if (selection.length > 1) {
      if (d) {
        e.preventDefault();
        moveMany(d[0], d[1]);
      } else if (key === "delete" || key === "backspace") {
        e.preventDefault();
        removeMany(selection);
      }
      return;
    }
    if (sel === null) return;
    const s = item.strokes[sel];
    if (d && selNode !== null && s?.nodes[selNode]) {
      e.preventDefault();
      const n = s.nodes[selNode];
      editStroke((x) => moveNode(x, selNode, { x: n.x + d[0], y: n.y + d[1] }));
    } else if (d && s) {
      // No point selected: arrows move the whole stroke.
      e.preventDefault();
      editStroke((x) => transformStroke(x, 1, 1, { x: 0, y: 0 }, d[0], d[1]));
    } else if (key === "delete" || key === "backspace") {
      e.preventDefault();
      if (selNode !== null && s && s.nodes.length > 2) {
        editStroke((x) => deleteNode(x, selNode));
        setSelNode(null);
      } else removeStroke(sel);
    }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const checks = useMemo(() => runChecks(draft), [draft]);
  const issues = checks.filter((c) => !c.ok).length;
  const selected = sel !== null ? item.strokes[sel] : undefined;
  const activity = activityOf(item);
  // A picture made before its real lines were kept, or on the old 500-cell grid: find its lines again once,
  // in the current form (no undo step — nothing the author did).
  const upgrading = useRef(false);
  useEffect(() => {
    const picture = item.paint?.picture;
    const src = item.guide?.image?.src;
    if (activity !== "color" || !picture || picture.raw?.startsWith("rle1:") || !src || upgrading.current) return;
    upgrading.current = true;
    void loadImage(src)
      .then((img) => {
        const fresh = pictureFrom(fittedPixels(img), picture.strength, picture.gap ?? 0, picture.erase ?? []);
        const cur = itemRef.current;
        if (cur.paint && cur.paint.picture?.raw === picture.raw && cur.paint.picture?.walls === picture.walls) {
          const walls = pictureWalls(fresh);
          // A smoothed picture's strokes are redrawn on the sharper grid too.
          const strokes = picture.smooth && walls ? smoothLines(walls, () => uid("s")) : cur.strokes;
          setItem({ ...cur, strokes, paint: { ...cur.paint, picture: { ...fresh, smooth: picture.smooth } } });
        }
      })
      .catch(() => undefined);
  }, [activity, item.paint?.picture, item.guide?.image?.src, setItem]);
  const [previewBand, setPreviewBand] = useState<"A"|"B"|"C">("B");
  const [tryingColor, setTryingColor] = useState(false);
  /** Where a colouring item is in its flow: drawing extra lines belongs to the Picture step. */
  const flowAt: (typeof COLOR_FLOW)[number] = tab === "shape" || tab === "picture" ? "picture" : tab === "colour" ? "steps" : tab;
  const paintSteps = item.paint?.steps ?? [];
  const flowDone: Record<(typeof COLOR_FLOW)[number], boolean> = {
    picture: hasArt(item),
    steps: paintSteps.length > 0 && checks.every((c) => c.id !== "paintAreas" || c.ok),
    details: item.title.trim().length > 0,
    publish: issues === 0,
  };
  /** Trace or Color. Colouring a picture is drawing, so a writing kind becomes a drawing; the grid goes, and the colour steps are kept either way. */
  const setActivity = (next: Activity) => {
    if (next === activity) return;
    edit(
      next === "color"
        ? { ...item, activity: "color", kind: modeOf(item.kind) === "writing" ? "drawing" : item.kind, grid: "none", paint: item.paint ?? { steps: [] } }
        : { ...item, activity: "trace" },
    );
    setTab(next === "color" ? "picture" : tab === "picture" ? "shape" : tab);
  };

  const onVoice = (voice?: TraceItem["voice"], voiceText?: TraceItem["voiceText"]) => {
    // Read now, not at render: an upload takes a while and the author may have edited since.
    const { voice: _v, voiceText: _w, ...rest } = itemRef.current;
    edit({ ...rest, ...(voice ? { voice } : {}), ...(voice && voiceText ? { voiceText } : {}) });
  };
  const siblings = (set?.itemIds ?? []).flatMap((i) => (i === item.id ? [draft] : (TraceDrafts.get(i) ?? [])));
  const standing = (d: TraceDraft) => (d === draft ? (d.item.id === item.id && issues === 0 ? "ready" : standingOf(d, { count: issues, onlyLook: onlyLook(d, checks) })) : standingOf(d, issuesOf(d)));
  const here = siblings.findIndex((d) => d.item.id === item.id);
  /** The next one in the set that still needs someone, going round from here. */
  const nextOpen = () => {
    for (let k = 1; k < siblings.length; k++) {
      const d = siblings[(here + k) % siblings.length];
      const s = standing(d);
      if (s && s !== "ready") return d.item.id;
    }
    return null;
  };
  /** Said and saved at once, so the next letter never waits for the pause after typing. */
  const sayRight = () => {
    const said = looksRight(draft);
    pendingRef.current = null;
    TraceDrafts.save(said);
    setDraft(said);
    const next = nextOpen();
    if (next) onGo(next);
    else if (set) onClose();
  };
  const print = item.guide?.glyph?.text ? !item.guide.glyph.hidden : null;
  const setPrint = (on: boolean) => item.guide?.glyph && edit({ ...item, guide: { ...item.guide, glyph: { ...item.guide.glyph, hidden: !on } } });

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-3 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <button type="button" onClick={onClose} className="inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-lg text-left font-bold text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300">
          <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{set ? set.title : t("traceStudio.home.loose")}</span>
        </button>
        <div className="flex items-center gap-1">
          <span role="status" className={`mr-1 text-sm ${saveFailed ? "font-semibold text-rose-700 dark:text-rose-300" : "text-muted"}`}>{saveFailed ? t("traceStudio.saveFailed") : t("traceStudio.col.save.saved")}</span>
          <UndoRedo history={history} undoLabel={t("traceStudio.undo")} redoLabel={t("traceStudio.redo")} />
        </div>
      </div>
      <FilmStrip drafts={siblings} current={item.id} standing={standing} onPick={onGo} />
      {activity === "color" && <h1 className="break-words text-xl font-bold text-ink">{nameOf(item) || t("traceStudio.untitled")}</h1>}

      {activity === "color" && (
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
          <UIStepper
            label={t("traceStudio.flow.label")}
            current={COLOR_FLOW.indexOf(flowAt)}
            onSelect={(i) => {
              setTryingColor(false);
              setTab(COLOR_FLOW[i]);
            }}
            steps={COLOR_FLOW.map((x) => ({ id: x, label: t(`traceStudio.flow.${x}`), complete: flowDone[x] }))}
          />
          <p className="text-sm text-muted">{t(`traceStudio.flow.${flowAt}Hint`)}</p>
        </div>
      )}

      {activity === "color" && tab === "shape" && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-indigo-50/60 px-4 py-2.5 text-sm text-body dark:bg-indigo-950/30">
          <PenLine className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
          <span className="min-w-0 flex-1">{t("traceStudio.flow.linesNote")}</span>
          <UIButton size="sm" onClick={() => setTab("picture")}>
            {t("traceStudio.flow.linesDone")}
          </UIButton>
        </div>
      )}

      {(activity === "trace" ? tab !== "colour" : tab === "shape") && (
        <div className="grid items-start gap-3 lg:grid-cols-[88px_minmax(0,1fr)] xl:grid-cols-[88px_minmax(0,1fr)_340px]">
          {/* Tools, each with its name */}
          <nav aria-label={t("traceStudio.tools")} className={themeSystem.card("default", "grid auto-cols-fr grid-flow-col gap-1 p-1.5 lg:grid-flow-row lg:auto-rows-auto lg:grid-cols-1")}>
            {/* Moving the page matters only once it is larger than the window. */}
            {TOOLS.filter((tool) => tool.rail || (tool.mode === "hand" && (view.size < FULL_VIEW.size || mode === "hand"))).map((tool) => (
              <RailButton key={tool.mode} icon={tool.icon} label={t(`traceStudio.rail.${tool.mode}`)} shortcut={tool.key} active={!watching && mode === tool.mode} onClick={() => { setWatching(false); setTesting(null); setMode(tool.mode); }} />
            ))}
            <ShapePicker onPick={addPrimitive} />
            <AutoStrokesButton
              item={item}
              onStrokes={(strokes, size, carrierBox) => {
                const glyph = item.guide?.glyph;
                edit({
                  ...item,
                  strokes: renumber(strokes),
                  ...(size && glyph && item.guide ? { guide: { ...item.guide, glyph: { ...glyph, ...size } } } : {}),
                  // A mark's faded base letter moves to where the letter really sits beside it.
                  ...(carrierBox && item.carrier ? { carrier: { ...item.carrier, box: carrierBox } } : {}),
                });
                select(strokes.length ? 0 : null);
                setMode("adjust");
              }}
            />
          </nav>

          <div className="flex min-w-0 flex-col gap-3">
            {testing && activity === "trace" ? (
              <div className="min-w-0">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <UIButton size="sm" variant="secondary" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setTesting(null)}>{t("traceStudio.watch.back")}</UIButton>
                  <BandPicker value={previewBand} change={setPreviewBand} />
                </div>
                <TracePlayer
                  ageBand={previewBand}
                  key={`${previewBand}-${testing}-${strokesPrint(item)}`}
                  item={item}
                  plan={draft.plan}
                  forceStep={testing}
                  onExit={() => setTesting(null)}
                  onResult={(step, res) => setDraft((d) => {
                    const at = strokesPrint(d.item);
                    const prev = d.tests[step];
                    const keep = prev && !prev.auto && prev.strokes === at && prev.accepted && prev.score >= res.score && !(!prev.accepted && res.accepted);
                    return keep ? d : { ...d, tests: { ...d.tests, [step]: { score: res.score, accepted: res.accepted, strokes: at } } };
                  })}
                />
              </div>
            ) : (
              <div className={themeSystem.card("default", "min-w-0")}>
                {watching ? (
                  <WrittenOrder key={strokesPrint(item)} item={item} className="mx-auto aspect-square w-full max-w-[max(360px,calc(100dvh-330px))]" />
                ) : (
                  // As large as fits with the bar below still on the screen.
                  <div className="mx-auto w-full max-w-[max(360px,calc(100dvh-330px))] overflow-hidden rounded-t-xl">
                  <StrokeEditor
                    item={item}
                    selection={selection}
                    selectedNode={selNode}
                    mode={mode}
                    magic={magic}
                    showCheckpoints={showCps || mode === "pin"}
                    showGrid={showGrid}
                    penWidth={penWidth}
                    showNumbers={showNumbers === "on"}
                    lineArt={activity === "color"}
                    view={view}
                    onView={setView}
                    onSelect={(s, n) => {
                      setSelection(s);
                      setSelNode(n ?? null);
                    }}
                    onBegin={begin}
                    onChange={setStrokes}
                    newId={() => uid("s")}
                  />
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2">
                  <UIButton size="sm" variant={watching ? "primary" : "secondary"} disabled={item.strokes.length === 0} icon={watching ? <Pencil className="h-4 w-4" /> : <Play className="h-4 w-4" />} onClick={() => setWatching(!watching)}>
                    {t(watching ? "traceStudio.watch.back" : "traceStudio.watch.play")}
                  </UIButton>
                  <span className="min-w-0 flex-1 basis-40 text-sm text-muted">{!watching && t(`traceStudio.rail.hint.${mode}`)}</span>
                  {!watching && (
                    <>
                      <div className="flex items-center">
                        <IconButton size="sm" label={t("traceStudio.zoomOut")} shortcut="−" tip="top" onClick={() => setView((v) => zoomView(v, 0.8))} disabled={view.size >= MAX_VIEW}><ZoomOut className="h-4 w-4" /></IconButton>
                        <button type="button" aria-label={t("traceStudio.fit")} title={t("traceStudio.fit")} className="min-h-8 w-12 rounded-lg text-center font-mono text-xs tabular-nums text-body hover:bg-surface-muted" onClick={() => { setView(FULL_VIEW); if (mode === "hand") setMode("adjust"); }}>{Math.round((1000 / view.size) * 100)}%</button>
                        <IconButton size="sm" label={t("traceStudio.zoomIn")} shortcut="+" tip="top" onClick={() => setView((v) => zoomView(v, 1.25))}><ZoomIn className="h-4 w-4" /></IconButton>
                      </div>
                      <UIMenu side="top" align="end" className="w-64" trigger={({ toggle, isOpen }) => <UIButton size="sm" variant="secondary" aria-haspopup="menu" aria-expanded={isOpen} onClick={toggle}>{t("traceStudio.show.title")}</UIButton>}>
                        {print !== null && <UIMenuItem isActive={print} onSelect={() => setPrint(!print)}>{t("traceStudio.show.print")}</UIMenuItem>}
                        <UIMenuItem isActive={showGrid} onSelect={() => setShowGrid((v) => !v)}>{t("traceStudio.show.grid")}</UIMenuItem>
                        <UIMenuItem isActive={showNumbers === "on"} onSelect={() => setShowNumbers((v) => (v === "on" ? "off" : "on"))}>{t("traceStudio.show.numbers")}</UIMenuItem>
                        <UIMenuItem isActive={showCps} onSelect={() => setShowCps((v) => !v)}>{t("traceStudio.show.checkpoints")}</UIMenuItem>
                      </UIMenu>
                      <UIMenu side="top" align="end" className="w-72" trigger={({ toggle, isOpen }) => <UIButton size="sm" variant="secondary" aria-haspopup="menu" aria-expanded={isOpen} onClick={toggle}>{t("traceStudio.help.title")}</UIButton>}>
                        <UIMenuItem isActive={magic.snap} onSelect={() => setMagic((m) => ({ ...m, snap: !m.snap }))}>{t("traceStudio.help.snap")}</UIMenuItem>
                        <UIMenuItem isActive={magic.autoConnect} onSelect={() => setMagic((m) => ({ ...m, autoConnect: !m.autoConnect }))}>{t("traceStudio.help.connect")}</UIMenuItem>
                        <UIMenuItem isActive={magic.gridOnly} onSelect={() => setMagic((m) => ({ ...m, gridOnly: !m.gridOnly }))}>{t("traceStudio.help.gridOnly")}</UIMenuItem>
                        <UIMenuLabel>{t("traceStudio.help.pen")}</UIMenuLabel>
                        {(Object.keys(PEN_WIDTHS) as PenSize[]).map((size) => (
                          <UIMenuItem key={size} isActive={penSize === size} onSelect={() => setPenSize(size)} icon={<span aria-hidden="true" className="flex w-4 justify-center"><span className="rounded-full bg-current" style={{ width: { fine: 4, medium: 8, bold: 13 }[size], height: { fine: 4, medium: 8, bold: 13 }[size] }} /></span>}>{t(`traceStudio.penSize.${size}`)}</UIMenuItem>
                        ))}
                      </UIMenu>
                    </>
                  )}
                </div>
              </div>
            )}
            {activity === "trace" && !testing && <AskBar draft={draft} checks={checks} onRight={sayRight} onNext={set && siblings.length > 1 ? () => onGo(siblings[(here + 1) % siblings.length].item.id) : undefined} onDetails={() => setTab("details")} />}
          </div>

          <div className="flex min-w-0 flex-col gap-3 lg:col-span-2 xl:col-span-1">
            {activity === "trace" && (
              <>
                <h1 className="break-words text-xl font-bold leading-relaxed text-ink" lang={item.script === "khmer" ? "km" : undefined}>{nameOf(item) || t("traceStudio.untitled")}</h1>
                <UITabs<Tab>
                  label={t("traceStudio.title")}
                  value={tab}
                  onChange={setTab}
                  items={(["shape", "steps", "details", ...(item.colorAfter ? (["colour"] as const) : [])] as const).map((x) => ({ id: x, label: t(`traceStudio.side.${x}`) }))}
                />
              </>
            )}
            {tab === "shape" && (
              <>
            <Section title={t("traceStudio.side.guide")} defaultOpen={item.strokes.length === 0}>
              <GuidePanel item={item} onChange={edit} />
            </Section>
                <div className={themeSystem.card("default", "flex flex-col gap-3 p-3")}>
              {item.strokes.length === 0 ? (
                <p className="text-sm text-muted">{t("traceStudio.noStrokes")}</p>
              ) : (
                <ol className="-mx-2 flex flex-col">
                  {item.strokes.map((s, i) => {
                    const Icon = ShapeIcon[s.shape === "curve" ? "curve" : s.shape];
                    const part = byParts && (i === 0 || s.part) ? partIndexes(item.strokes)[i] : null;
                    return [
                      part !== null && (
                        <li key={`${s.id}-part`} className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                          {t("traceStudio.partN", { n: part + 1 })}
                          {s.part?.title ? ` · ${s.part.title}` : ""}
                        </li>
                      ),
                      <li key={s.id} className={`group flex items-center gap-2 rounded-xl px-2 py-1 ${selection.includes(i) ? "bg-indigo-50 dark:bg-indigo-950/40" : "hover:bg-surface-muted"}`}>
                        <button
                          onClick={(e) => (e.shiftKey || e.metaKey || e.ctrlKey ? selectMany(selection.includes(i) ? selection.filter((x) => x !== i) : [...selection, i]) : select(i))}
                          className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left"
                        >
                          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${selection.includes(i) ? "bg-indigo-600" : "bg-indigo-300 dark:bg-indigo-700"}`}>{badge(s.order, item)}</span>
                          <span className="text-indigo-700 dark:text-indigo-300">
                            <Icon />
                          </span>
                          <span className="truncate text-sm text-ink">{t(`traceStudio.shape.${s.shape}`)}</span>
                          {s.group && (
                            <span title={t("traceStudio.inGroup")} className="text-indigo-500">
                              <Group2 className="h-4 w-4" />
                            </span>
                          )}
                          {s.join === "continue" && (
                            <span title={t("traceStudio.carriesOn")} className="text-muted">
                              <Link2 className="h-4 w-4" />
                            </span>
                          )}
                        </button>
                        <span className={`flex gap-0.5 ${selection.includes(i) ? "" : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"}`}>
                          <IconButton size="sm" label={t("traceStudio.moveUp")} shortcut="" disabled={i === 0} onClick={() => moveStroke(i, -1)}>
                            <ChevronUp className="h-4 w-4" />
                          </IconButton>
                          <IconButton size="sm" label={t("traceStudio.moveDown")} disabled={i === item.strokes.length - 1} onClick={() => moveStroke(i, 1)}>
                            <ChevronDown className="h-4 w-4" />
                          </IconButton>
                          <IconButton size="sm" tone="danger" label={t("traceStudio.delete")} onClick={() => removeStroke(i)}>
                            <Trash2 className="h-4 w-4" />
                          </IconButton>
                        </span>
                      </li>,
                    ];
                  })}
                </ol>
              )}
              {offPage.length > 0 && (
                <div className="flex flex-col gap-2 rounded-xl bg-indigo-50 p-3 text-sm dark:bg-indigo-950/40">
                  <p className="text-ink">{t("traceStudio.offPage", { count: offPage.length })}</p>
                  <UIButton size="sm" variant="secondary" icon={<Scissors className="h-4 w-4" />} onClick={trimPage}>
                    {t("traceStudio.trimPage")}
                  </UIButton>
                </div>
              )}
                  <div className="flex flex-wrap gap-1.5 border-t border-line pt-2">
                    <LabelButton icon={<CopyPlus className="h-4 w-4" />} label={sel !== null ? t("traceStudio.copyStroke") : t("traceStudio.copyAll")} title="⌘C" onClick={() => copy()} disabled={item.strokes.length === 0} />
                    {clipCount > 0 && <LabelButton icon={<ClipboardPaste className="h-4 w-4" />} label={t("traceStudio.paste", { count: clipCount })} title="⌘V" onClick={paste} />}
                  </div>
                </div>
            {selection.length > 1 ? (
              <Section title={t("traceStudio.selectedCount", { count: selection.length })}>
                <Group label={t("traceStudio.groupLabel")}>
                  <IconButton size="sm" label={t("traceStudio.group")} shortcut="⌘G" onClick={group}>
                    <Group2 className="h-4 w-4" />
                  </IconButton>
                  <IconButton size="sm" label={t("traceStudio.ungroup")} shortcut="⇧⌘G" disabled={!selection.some((i) => item.strokes[i]?.group)} onClick={ungroup}>
                    <Ungroup className="h-4 w-4" />
                  </IconButton>
                </Group>
                <Group label={t("traceStudio.groupTransform")}>
                  <IconButton size="sm" label={t("traceStudio.mirrorH")} onClick={() => edit({ ...item, strokes: mirrorSelection(item.strokes, selection, "horizontal") })}>
                    <FlipHorizontal2 className="h-4 w-4" />
                  </IconButton>
                  <IconButton size="sm" label={t("traceStudio.mirrorV")} onClick={() => edit({ ...item, strokes: mirrorSelection(item.strokes, selection, "vertical") })}>
                    <FlipVertical2 className="h-4 w-4" />
                  </IconButton>
                  <IconButton size="sm" label={t("traceStudio.duplicate")} shortcut="⌘D" onClick={duplicateMany}>
                    <Copy className="h-4 w-4" />
                  </IconButton>
                  <IconButton size="sm" tone="danger" label={t("traceStudio.delete")} shortcut="⌫" onClick={() => removeMany(selection)}>
                    <Trash2 className="h-4 w-4" />
                  </IconButton>
                </Group>
                <SubSection id="size" title={t("traceStudio.sub.size")}>
                  {/* One width for all of them — thin a whole drawing in one go. Starts from the first one's. */}
                  <Slider
                    label={t("traceStudio.width")}
                    value={item.strokes[selection[0]]?.width ?? 60}
                    min={6}
                    max={140}
                    onChange={(v) => edit({ ...item, strokes: item.strokes.map((s, i) => (selection.includes(i) ? { ...s, width: v } : s)) })}
                  />
                </SubSection>
                <SubSection id="picture" title={t("traceStudio.sub.picture")}>
                  <StrokeArrange item={item} selection={selection} onChange={edit} />
                  <StrokeLook item={item} selection={selection} onChange={edit} />
                </SubSection>
                <p className="text-xs text-muted">{t("traceStudio.multiHint")}</p>
              </Section>
            ) : selected && sel !== null ? (
              <Section key={selected.id} title={t("traceStudio.strokeN", { n: badge(selected.order, item) })}>
                {selected.group && (
                  <div className="flex items-center gap-2 rounded-xl bg-indigo-50 px-3 py-2 text-xs text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200">
                    <Group2 className="h-4 w-4" />
                    <span className="flex-1">{t("traceStudio.inGroup")}</span>
                    <button className="font-semibold underline-offset-2 hover:underline" onClick={() => selectMany(expandGroups(item.strokes, [sel!]))}>
                      {t("traceStudio.selectGroup")}
                    </button>
                    <button className="font-semibold underline-offset-2 hover:underline" onClick={ungroup}>
                      {t("traceStudio.ungroup")}
                    </button>
                  </div>
                )}

                {byParts && <StrokePart item={item} index={sel} onChange={edit} />}
                <Inspector
                  order={
                    item.strokes.length > 1 && (
                      <SubSection id="order" title={t("traceStudio.order")} aside={t("traceStudio.orderOf", { n: badge(selected.order, item), total: item.strokes.length })} defaultOpen={false}>
                        <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={t("traceStudio.order")}>
                          {item.strokes.map((s, j) => (
                            <button
                              key={s.id}
                              type="button"
                              role="radio"
                              aria-checked={j === sel}
                              title={j === sel ? undefined : t("traceStudio.swapWith", { n: badge(s.order, item) })}
                              onClick={() => swapStrokes(sel, j)}
                              className={`h-8 min-w-8 rounded-lg px-1.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                                j === sel ? "bg-indigo-600 text-white" : "border border-line bg-surface text-ink hover:border-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                              }`}
                            >
                              {badge(s.order, item)}
                            </button>
                          ))}
                        </div>
                        <p className="text-xs text-muted">{t("traceStudio.orderHint")}</p>
                      </SubSection>
                    )
                  }
                  stroke={selected}
                  index={sel}
                  node={selNode}
                  item={item}
                  onEdit={editStroke}
                  onDuplicate={() => {
                    edit({ ...item, strokes: renumber([...item.strokes, { ...structuredClone(selected), id: uid("s"), join: "lift" }]) });
                    select(item.strokes.length);
                  }}
                  onDelete={() => removeStroke(sel)}
                  onSplitNode={splitHere}
                  onDeleteNode={() => {
                    if (selNode === null) return;
                    editStroke((x) => deleteNode(x, selNode));
                    setSelNode(null);
                  }}
                  onConnect={() => sel > 0 && editStroke((s) => connectToPrevious(s, item.strokes[sel - 1]))}
                  onFit={(target, how) => editStroke((s) => fitStroke(s, strokeBox(item.strokes[target]), how))}
                  onPins={() => { setWatching(false); setMode("pin"); }}
                  look={
                <SubSection id="picture" title={t("traceStudio.sub.picture")}>
                  <StrokeArrange item={item} selection={selection} onChange={edit} />
                  <StrokeLook item={item} selection={selection} onChange={edit} />
                </SubSection>
                  }
                />
              </Section>
            ) : (
              item.strokes.length > 0 && <p className="text-sm text-muted">{t("traceStudio.selectHint")}</p>
            )}
              </>
            )}
            {activity === "trace" && tab === "steps" && <StepsPanel draft={draft} onChange={setDraft} checks={checks} testing={testing} onTest={(s) => { setWatching(false); setTesting(s); }} />}
            {activity === "trace" && tab === "details" && <DetailsPanel item={item} onChange={edit} onPen={setPenSize} activity={<ActivitySwitch value={activity} onChange={setActivity} />} voice={<VoiceRecord item={item} onVoice={onVoice} />} />}
          </div>
        </div>
      )}

      {tab === "picture" && <PaintPicture item={item} onChange={edit} history={history} onDrawLines={() => setTab("shape")} onNext={() => setTab("steps")} />}
      {tab === "steps" && activity === "color" && <PaintSteps item={item} onChange={edit} history={history} />}
      {tab === "colour" && activity === "trace" && (
        <div className="flex flex-col gap-3">
          <UIButton size="sm" variant="secondary" className="self-start" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setTab("shape")}>{t("traceStudio.watch.back")}</UIButton>
          {item.colorAfter && <PaintSteps item={item} onChange={edit} history={history} />}
        </div>
      )}
      {activity === "color" && tab === "details" && <div className="max-w-3xl"><DetailsPanel item={item} onChange={edit} onPen={setPenSize} activity={<ActivitySwitch value={activity} onChange={setActivity} />} voice={<VoiceRecord item={item} onVoice={onVoice} />} /></div>}
      {tab === "publish" &&
        (tryingColor ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <UIButton size="sm" variant="secondary" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setTryingColor(false)}>
                {t("traceStudio.paint.backToEdit")}
              </UIButton>
              <span className="text-sm text-muted">{t("traceStudio.paint.tryNote")}</span>
            </div>
            <BandPicker value={previewBand} change={setPreviewBand}/>
            <ColorPlayer key={previewBand} ageBand={previewBand} item={item} sandbox onExit={() => setTryingColor(false)} />
          </div>
        ) : (
          <PaintPublish item={item} ready={issues === 0} checks={<ChecksList checks={checks} />} onTry={() => setTryingColor(true)} />
        ))}

      {/* Back and Next through a colouring item's steps (the Picture step has its own Next). */}
      {activity === "color" && (tab === "steps" || tab === "details" || (tab === "publish" && !tryingColor)) && (
        <div className="flex items-center justify-between gap-2 border-t border-line pt-4">
          <UIButton variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setTab(COLOR_FLOW[COLOR_FLOW.indexOf(flowAt) - 1])}>
            {t(`traceStudio.flow.${COLOR_FLOW[COLOR_FLOW.indexOf(flowAt) - 1]}`)}
          </UIButton>
          {flowAt !== "publish" && (
            <UIButton icon={<ArrowRight className="h-4 w-4" />} onClick={() => setTab(COLOR_FLOW[COLOR_FLOW.indexOf(flowAt) + 1])}>
              {t("traceStudio.flow.next", { step: t(`traceStudio.flow.${COLOR_FLOW[COLOR_FLOW.indexOf(flowAt) + 1]}`) })}
            </UIButton>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================== pieces */

/** Nothing is wrong: Koda's own writing test, or someone's look, is all that is left. */
const onlyLook = (d: TraceDraft, checks: ReturnType<typeof runChecks>) => checks.every((c) => c.ok || c.id === "looked" || c.id === "tested") && testFault(d) === null;

/** Under the page: what is wrong, or the one question only a person can answer, or that it is ready. */
function AskBar({ draft, checks, onRight, onNext, onDetails }: { draft: TraceDraft; checks: ReturnType<typeof runChecks>; onRight(): void; onNext?: () => void; onDetails(): void }) {
  const { t } = useT();
  if (draft.item.strokes.length === 0) return null;
  const open = checks.filter((c) => !c.ok);
  const fault = testFault(draft);
  const wrong = verdict(draft) === "wrong";
  const next = onNext && <UIButton size="sm" variant="secondary" onClick={onNext}>{t("traceStudio.written.next")}</UIButton>;
  if (open.length === 0) return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-emerald-50 px-4 py-3 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
      <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 font-bold">{t("traceStudio.state.ready")}</p>
      {next}
    </div>
  );
  const faults = open.filter((c) => c.id !== "looked" && !(c.id === "tested" && !fault));
  if (faults.length > 0) return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-rose-50 px-4 py-3 text-rose-900 dark:bg-rose-950/40 dark:text-rose-100">
      <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 basis-52">
        <p className="font-bold">{t("traceStudio.ask.fix")}</p>
        <ul className="text-sm">
          {faults.map((c) => <li key={c.id}>{c.id === "tested" ? t(`traceStudio.ask.fault.${fault}`) : `${t(`traceStudio.ask.problem.${c.id}`)}${c.strokes?.length ? ` (${c.strokes.join(", ")})` : ""}`}</li>)}
        </ul>
      </div>
      {faults.some((c) => c.id === "hasTitle") ? <UIButton size="sm" variant="secondary" onClick={onDetails}>{t("traceStudio.side.details")}</UIButton> : next}
    </div>
  );
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-indigo-50 px-4 py-3 text-ink dark:bg-indigo-950/40">
      <div className="min-w-0 flex-1 basis-52">
        <p className="font-bold">{t(wrong ? "traceStudio.ask.marked" : "traceStudio.ask.taught")}</p>
        <p className="text-sm text-body">{t(wrong ? "traceStudio.ask.markedNote" : "traceStudio.ask.taughtNote")}</p>
      </div>
      <UIButton variant="success" icon={<Check className="h-4 w-4" />} onClick={onRight}>{t(onNext ? "traceStudio.ask.rightNext" : "traceStudio.written.right")}</UIButton>
    </div>
  );
}

/** What the child does with this item: trace its strokes, or colour its line art. */
function ActivitySwitch({ value, onChange }: { value: Activity; onChange(a: Activity): void }) {
  const { t } = useT();
  const options: { id: Activity; icon: React.ReactNode }[] = [
    { id: "trace", icon: <PenLine className="h-4 w-4" /> },
    { id: "color", icon: <Palette className="h-4 w-4" /> },
  ];
  return (
    <div role="radiogroup" aria-label={t("traceStudio.activity.label")} className="flex items-center gap-0.5 rounded-xl bg-surface-muted p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          title={t(`traceStudio.activity.${o.id}Hint`)}
          onClick={() => onChange(o.id)}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
            value === o.id ? "bg-surface text-indigo-700 shadow-sm dark:text-indigo-300" : "text-muted hover:text-ink"
          }`}
        >
          {o.icon}
          {t(`traceStudio.activity.${o.id}`)}
        </button>
      ))}
    </div>
  );
}

/** One rail button that opens every ready-made shape; each is added as an ordinary, editable stroke. */
function ShapePicker({ onPick }: { onPick(p: Primitive): void }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <RailButton icon={<Shapes className="h-5 w-5" aria-hidden="true" />} label={t("traceStudio.rail.shape")} expanded={open} onClick={() => setOpen((o) => !o)} />
      {open && (
        <div
          role="menu"
          className={`${railPopover} lg:w-72`}
        >
          <p className="text-xs text-muted">{t("traceStudio.shapesNote")}</p>
          <div className="grid grid-cols-4 gap-1">
            {PRIMITIVES.map((p) => {
              const Icon = ShapeIcon[p];
              return (
                <button
                  key={p}
                  role="menuitem"
                  onClick={() => {
                    onPick(p);
                    setOpen(false);
                  }}
                  className="flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] text-muted hover:bg-indigo-50 hover:text-indigo-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:bg-indigo-950/50 dark:hover:text-indigo-200"
                >
                  <Icon />
                  <span className="leading-tight">{t(`traceStudio.primitive.${p}`)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/** One click per age: the look, strictness, line widths, pen and colouring brush that suit it. */
function StylePresets({ item, onChange, onPen }: { item: TraceItem; onChange(i: TraceItem): void; onPen(p: PenSize): void }) {
  const { t } = useT();
  const current = presetOf(item);
  return (
    <Section title={t("traceStudio.style.title")} aside={current ? t(`traceStudio.style.${current}`) : t("traceStudio.style.custom")}>
      <p className="text-xs text-muted">{t("traceStudio.style.note")}</p>
      <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-1">
        {STYLE_PRESETS_ORDER.map((p) => (
          <button
            key={p}
            type="button"
            aria-pressed={current === p}
            onClick={() => {
              onChange(applyPreset(item, p));
              onPen(STYLE_PRESETS[p].pen);
            }}
            className={`flex flex-col gap-1 rounded-2xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              current === p ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40" : "border-line bg-surface hover:border-indigo-300"
            }`}
          >
            <span className="text-sm font-semibold text-ink">{t(`traceStudio.style.${p}`)}</span>
            <span className="text-xs text-muted">{t(`traceStudio.style.${p}Note`)}</span>
          </button>
        ))}
      </div>
    </Section>
  );
}

/** Part by part: whether this stroke begins a new part, and the part's name ("Add the roof"). */
function StrokePart({ item, index, onChange }: { item: TraceItem; index: number; onChange(item: TraceItem): void }) {
  const { t } = useT();
  const stroke = item.strokes[index];
  const begins = index === 0 || Boolean(stroke.part);
  const n = partIndexes(item.strokes)[index] + 1;
  const set = (part: Stroke["part"]) =>
    onChange({
      ...item,
      strokes: item.strokes.map((s, i) => {
        if (i !== index) return s;
        const { part: _p, ...bare } = s;
        return part ? { ...bare, part } : bare;
      }),
    });
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-indigo-50 p-3 dark:bg-indigo-950/40">
      {index > 0 && (
        <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
          <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={begins} onChange={(e) => set(e.target.checked ? { title: "" } : undefined)} />
          {t("traceStudio.beginsPart")}
        </label>
      )}
      {begins ? (
        <Field label={t("traceStudio.partTitle", { n })}>
          <input className={inputCls} placeholder={t("traceStudio.partTitleHint")} value={stroke.part?.title ?? ""} onChange={(e) => set({ title: e.target.value })} />
        </Field>
      ) : (
        <p className="text-xs text-muted">{t("traceStudio.inPart", { n })}</p>
      )}
    </div>
  );
}

/**
 * Arrange the selected strokes in the picture: front and back (apart from the
 * writing order), and solid — a closed shape that hides what lies behind it.
 */
function StrokeArrange({ item, selection, onChange }: { item: TraceItem; selection: number[]; onChange(item: TraceItem): void }) {
  const { t } = useT();
  const strokes = selection.map((i) => item.strokes[i]).filter(Boolean);
  const fillable = strokes.length > 0 && strokes.every(canFill);
  const solid = fillable && strokes.every((s) => s.fill === "paper");
  // Open lines that could be closed (a dot has no inside, ever).
  const closable = !fillable && strokes.length > 0 && strokes.every((s) => s.shape !== "dot" && s.nodes.length > 1);
  const move = (how: Restack) => onChange({ ...item, strokes: restack(item.strokes, selection, how) });
  const each = (fn: (s: Stroke) => Stroke) => {
    const pick = new Set(selection);
    onChange({ ...item, strokes: item.strokes.map((s, i) => (pick.has(i) ? fn(s) : s)) });
  };
  const icon = "h-4 w-4";
  return (
    <>
      <div className="flex flex-col gap-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{t("traceStudio.arrange")}</span>
        <div className="grid grid-cols-2 gap-1.5">
          <LabelButton icon={<BringToFront className={icon} />} label={t("traceStudio.toFront")} title="⇧⌘]" onClick={() => move("front")} />
          <LabelButton icon={<SendToBack className={icon} />} label={t("traceStudio.toBack")} title="⇧⌘[" onClick={() => move("back")} />
          <LabelButton icon={<ChevronsUp className={icon} />} label={t("traceStudio.forward")} title="⌘]" onClick={() => move("forward")} />
          <LabelButton icon={<ChevronsDown className={icon} />} label={t("traceStudio.backward")} title="⌘[" onClick={() => move("backward")} />
        </div>
      </div>
      {fillable ? (
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 accent-indigo-600"
            checked={solid}
            onChange={(e) =>
              each((s) => {
                const { fill: _f, ...bare } = s;
                return e.target.checked ? { ...bare, fill: "paper" } : bare;
              })
            }
          />
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-ink">{t("traceStudio.solid")}</span>
            <span className="text-xs text-muted">{t("traceStudio.solidNote")}</span>
          </span>
        </label>
      ) : (
        <div className="flex flex-col gap-1.5 rounded-xl bg-surface-muted p-3">
          <span className="text-xs text-muted">
            <span className="font-semibold text-ink">{t("traceStudio.solid")}</span> · {t("traceStudio.solidClosedOnly")}
          </span>
          {closable && <LabelButton icon={<Circle className={icon} />} label={t("traceStudio.closeShape")} onClick={() => each((s) => ({ ...s, closed: true }))} />}
        </div>
      )}
    </>
  );
}

/**
 * The look of the selected strokes — e.g. thin wheels on a drawing that keeps
 * its bands. Each setting follows the item's (Details) until set here.
 */
function StrokeLook({ item, selection, onChange }: { item: TraceItem; selection: number[]; onChange(item: TraceItem): void }) {
  const { t } = useT();
  const strokes = selection.map((i) => item.strokes[i]).filter(Boolean);
  const set = (key: keyof TraceLook, value: "" | "on" | "off") => {
    const pick = new Set(selection);
    onChange({
      ...item,
      strokes: item.strokes.map((s, i) => {
        if (!pick.has(i)) return s;
        const { [key]: _k, ...rest } = s.look ?? {};
        const look: TraceLook = value === "" ? rest : { ...rest, [key]: value === "on" };
        const { look: _l, ...bare } = s;
        return Object.keys(look).length ? { ...bare, look } : bare;
      }),
    });
  };
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{t("traceStudio.strokeLook")}</span>
      {(["thin", "dashed", "dotted", "hideNumbers", "hideArrows"] as (keyof TraceLook)[]).map((key) => {
        const values = new Set(strokes.map((s) => (s.look?.[key] === undefined ? "" : s.look[key] ? "on" : "off")));
        // Several strokes set differently: no choice is lit until one is picked.
        const value = values.size === 1 ? ([...values][0] as "" | "on" | "off") : null;
        return (
          <div key={key} className="flex flex-col gap-1">
            <span className="text-sm text-ink">
              {t(`traceStudio.lookName.${key}`)}
              {value === null && <span className="ml-2 text-xs text-muted">· {t("traceStudio.lookMixed")}</span>}
            </span>
            <TextSegment<"" | "on" | "off">
              label={t(`traceStudio.lookName.${key}`)}
              value={value}
              onChange={(v) => set(key, v)}
              options={[
                { value: "", label: t("traceStudio.lookFollow", { state: item.look?.[key] ? t("traceStudio.lookOn") : t("traceStudio.lookOff") }) },
                { value: "on", label: t("traceStudio.lookOn") },
                { value: "off", label: t("traceStudio.lookOff") },
              ]}
            />
          </div>
        );
      })}
    </div>
  );
}

function Inspector({
  order,
  stroke,
  index,
  node,
  item,
  onEdit,
  onDuplicate,
  onDelete,
  onDeleteNode,
  onSplitNode,
  onConnect,
  onFit,
  onPins,
  look,
}: {
  /** The writing-order picker, shown under the quick actions. */
  order: React.ReactNode;
  stroke: Stroke;
  index: number;
  node: number | null;
  item: TraceItem;
  onEdit(fn: (s: Stroke) => Stroke): void;
  onDuplicate(): void;
  onDelete(): void;
  onDeleteNode(): void;
  onSplitNode(): void;
  onConnect(): void;
  onFit(target: number, how: FitHow): void;
  onPins(): void;
  /** How it sits and looks in the picture, last under "More". */
  look: React.ReactNode;
}) {
  const { t } = useT();
  const others = item.strokes.flatMap((s, i) => (i !== index && s.nodes.length > 1 && s.shape !== "dot" ? [i] : []));
  const [fitTarget, setFitTarget] = useState<number | null>(null);
  const target = fitTarget !== null && others.includes(fitTarget) ? fitTarget : (others[0] ?? null);
  const dot = stroke.shape === "dot" || stroke.nodes.length === 1;
  // Bend/straighten act on the segment that starts at the selected point (or the first).
  const seg = node !== null ? Math.min(node, Math.max(0, stroke.nodes.length - (stroke.closed ? 1 : 2))) : 0;
  const n = node !== null ? stroke.nodes[node] : undefined;
  const icon = "h-4 w-4";
  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {!dot && <LabelButton icon={<ArrowLeftRight className={icon} />} label={t("traceStudio.main.turn")} onClick={() => onEdit(reverseStroke)} />}
        {!dot && <LabelButton icon={<Spline className={icon} />} label={t("traceStudio.main.smooth")} onClick={() => onEdit(blendAll)} />}
        <LabelButton icon={<Trash2 className={icon} />} tone="danger" label={t("traceStudio.delete")} title="⌫" onClick={onDelete} />
      </div>
      <Slider label={t("traceStudio.main.thick")} value={stroke.width} min={6} max={140} onChange={(v) => onEdit((s) => ({ ...s, width: v }))} />
      {stroke.width < MIN_TOLERANCE_WIDTH && <p className="text-xs text-muted">{t("traceStudio.widthThinNote")}</p>}

      {n && node !== null && (
        <SubSection id="point" title={t("traceStudio.pointN", { n: node + 1 })}>
          <TextSegment<NodeType>
            label={t("traceStudio.pointN", { n: node + 1 })}
            value={n.type}
            onChange={(v) => onEdit((s) => setNodeType(s, node, v))}
            options={[
              { value: "corner", label: t("traceStudio.node.corner"), icon: <Square className="h-3.5 w-3.5" /> },
              { value: "smooth", label: t("traceStudio.node.smooth"), icon: <Circle className="h-3.5 w-3.5" /> },
              { value: "symmetric", label: t("traceStudio.node.symmetric"), icon: <Diamond className="h-3.5 w-3.5" /> },
            ]}
          />
          <div className="grid grid-cols-2 gap-2">
            {(["x", "y"] as const).map((axis) => (
              <Field key={axis} label={axis.toUpperCase()}>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  className={inputCls}
                  value={Math.round(n[axis])}
                  onChange={(e) => onEdit((s) => moveNode(s, node, { x: axis === "x" ? Number(e.target.value) : n.x, y: axis === "y" ? Number(e.target.value) : n.y }))}
                />
              </Field>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <LabelButton
              icon={<Scissors className={icon} />}
              label={t("traceStudio.splitHere")}
              title="X"
              disabled={stroke.shape === "dot" || (!stroke.closed && (node === 0 || node === stroke.nodes.length - 1))}
              onClick={onSplitNode}
            />
            <LabelButton icon={<Trash2 className={icon} />} tone="danger" label={t("traceStudio.deletePoint")} disabled={stroke.nodes.length <= 2} onClick={onDeleteNode} />
          </div>
        </SubSection>
      )}

      <SubSection id="more" title={t("traceStudio.main.more")} defaultOpen={false}>
      <div className="flex flex-wrap gap-1.5">
        <LabelButton icon={<FlipHorizontal2 className={icon} />} label={t("traceStudio.mirrorH")} onClick={() => onEdit((s) => mirrorStroke(s, "horizontal"))} />
        <LabelButton icon={<FlipVertical2 className={icon} />} label={t("traceStudio.mirrorV")} onClick={() => onEdit((s) => mirrorStroke(s, "vertical"))} />
        <LabelButton icon={<Copy className={icon} />} label={t("traceStudio.duplicate")} title="⌘D" onClick={onDuplicate} />
        {!dot && <LabelButton icon={<MapPin className={icon} />} label={t("traceStudio.mode.pin")} title="K" onClick={onPins} />}
      </div>

      {order}

      <SubSection id="shape" title={t("traceStudio.sub.shape")} aside={t(`traceStudio.shape.${stroke.shape}`)}>
        <IconSegment<StrokeShape>
          value={stroke.shape}
          onChange={(v) => onEdit((s) => ({ ...s, shape: v }))}
          options={SHAPES.map((x) => {
            const Icon = ShapeIcon[x];
            return { value: x, label: t(`traceStudio.shape.${x}`), icon: <Icon /> };
          })}
        />
        {!dot && (
          <>
            <TextSegment<"open" | "closed">
              label={t("traceStudio.sub.ends")}
              value={stroke.closed ? "closed" : "open"}
              onChange={(v) => onEdit((s) => ({ ...s, closed: v === "closed" }))}
              options={[
                { value: "open", label: t("traceStudio.endsOpen") },
                { value: "closed", label: t("traceStudio.endsClosed"), icon: <Circle className="h-3.5 w-3.5" /> },
              ]}
            />
            <Group label={t("traceStudio.groupCurve")}>
              <IconButton size="sm" label={t("traceStudio.bendUp")} onClick={() => onEdit((s) => bendSegment(s, seg, "up"))}>
                <ShapeIcon.bendUp />
              </IconButton>
              <IconButton size="sm" label={t("traceStudio.bendDown")} onClick={() => onEdit((s) => bendSegment(s, seg, "down"))}>
                <ShapeIcon.bendDown />
              </IconButton>
              <IconButton size="sm" label={node !== null ? t("traceStudio.straightenSegment") : t("traceStudio.straighten")} onClick={() => onEdit((s) => straighten(s, node !== null ? seg : undefined))}>
                <Minus className={icon} />
              </IconButton>
              <IconButton size="sm" label={t("traceStudio.blendAll")} onClick={() => onEdit(blendAll)}>
                <Spline className={icon} />
              </IconButton>
              {/* A round loop at the chosen point, or the end: the head of ង, which bending cannot make. */}
              {!stroke.closed && (
                <>
                  <IconButton size="sm" label={t("traceStudio.loopLeft")} onClick={() => onEdit((s) => addLoop(s, node ?? s.nodes.length - 1, "left"))}>
                    <RotateCcw className={icon} />
                  </IconButton>
                  <IconButton size="sm" label={t("traceStudio.loopRight")} onClick={() => onEdit((s) => addLoop(s, node ?? s.nodes.length - 1, "right"))}>
                    <RotateCw className={icon} />
                  </IconButton>
                </>
              )}
              <IconButton size="sm" label={t("traceStudio.simplify")} onClick={() => onEdit((s) => simplifyStroke(s, 4))}>
                <Wand2 className={icon} />
              </IconButton>
            </Group>
          </>
        )}
      </SubSection>

      <SubSection id="size" title={t("traceStudio.main.fit")} defaultOpen={false}>
        {!dot && target !== null && (
          <Group label={t("traceStudio.fitTo")}>
            <select aria-label={t("traceStudio.fitTo")} className={`${inputCls} !w-auto min-w-28`} value={target} onChange={(e) => setFitTarget(Number(e.target.value))}>
              {others.map((i) => (
                <option key={i} value={i}>
                  {t("traceStudio.strokeN", { n: badge(item.strokes[i].order, item) })}
                </option>
              ))}
            </select>
            <IconButton size="sm" label={t("traceStudio.fitInside")} onClick={() => onFit(target, "inside")}>
              <Scaling className={icon} />
            </IconButton>
            <IconButton size="sm" label={t("traceStudio.fitStretch")} onClick={() => onFit(target, "stretch")}>
              <Maximize className={icon} />
            </IconButton>
            <IconButton size="sm" label={t("traceStudio.fitWidth")} onClick={() => onFit(target, "width")}>
              <MoveHorizontal className={icon} />
            </IconButton>
            <IconButton size="sm" label={t("traceStudio.fitHeight")} onClick={() => onFit(target, "height")}>
              <MoveVertical className={icon} />
            </IconButton>
            <IconButton size="sm" label={t("traceStudio.fitCenter")} onClick={() => onFit(target, "center")}>
              <AlignCenter className={icon} />
            </IconButton>
          </Group>
        )}
        {stroke.badge && (
          <UIButton size="sm" variant="secondary" icon={<Hash className="h-4 w-4" />} onClick={() => onEdit((s) => ({ ...s, badge: undefined }))}>
            {t("traceStudio.autoBadge")}
          </UIButton>
        )}
      </SubSection>

      <SubSection id="writing" title={t("traceStudio.sub.writing")} defaultOpen={false}>
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{t("traceStudio.join")}</span>
          <TextSegment<Stroke["join"]>
            label={t("traceStudio.join")}
            value={stroke.join}
            disabled={index === 0}
            onChange={(v) => onEdit((s) => ({ ...s, join: v }))}
            options={[
              { value: "lift", label: t("traceStudio.joinLift"), icon: <Unlink className="h-3.5 w-3.5" /> },
              { value: "continue", label: t("traceStudio.joinContinue"), icon: <Link2 className="h-3.5 w-3.5" /> },
            ]}
          />
          {index > 0 && <LabelButton icon={<Magnet className={icon} />} label={t("traceStudio.connectPrev")} onClick={onConnect} />}
        </div>
        <Field label={t("traceStudio.instruction")}>
          <input className={inputCls} value={stroke.instruction ?? ""} onChange={(e) => onEdit((s) => ({ ...s, instruction: e.target.value || undefined }))} />
        </Field>
        {!dot && (
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <MapPin className="h-3.5 w-3.5" />
            {t("traceStudio.pinnedCount", { count: stroke.checkpoints.filter((c) => c.pinned).length })}
          </p>
        )}
      </SubSection>
      {look}
      </SubSection>
    </>
  );
}

/** Downscale an uploaded picture so a draft stays small enough to keep on the device. */
function readPicture(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const max = 900;
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function GuidePanel({ item, onChange }: { item: TraceItem; onChange(i: TraceItem): void }) {
  const { t } = useT();
  const fileRef = useRef<HTMLInputElement>(null);
  const glyph = item.guide?.glyph ?? { text: "", size: 720, x: 500, y: 780 };
  const image = item.guide?.image;
  const setGlyph = (g: Partial<typeof glyph>) => onChange({ ...item, guide: { ...item.guide, glyph: { ...glyph, ...g } } });
  const setImage = (g: Partial<NonNullable<typeof image>>) => image && onChange({ ...item, guide: { ...item.guide, image: { ...image, ...g } } });
  return (
    <>
      <p className="text-xs text-muted">{t("traceStudio.guideNote")}</p>
      <Field label={t("traceStudio.glyph")}>
        <span className="flex items-center gap-1">
          <input className={`${inputCls} text-2xl`} lang="km" value={glyph.text} placeholder={t("traceStudio.glyphPlaceholder")} onChange={(e) => setGlyph({ text: e.target.value })} />
          {glyph.text && (
            <IconButton size="sm" label={glyph.hidden ? t("traceStudio.showGuide") : t("traceStudio.hideGuide")} active={!glyph.hidden} onClick={() => setGlyph({ hidden: !glyph.hidden })}>
              {glyph.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </IconButton>
          )}
        </span>
      </Field>
      {glyph.text && (
        <div className="grid grid-cols-3 gap-3">
          <Slider label={t("traceStudio.size")} value={glyph.size} min={200} max={1100} step={10} onChange={(v) => setGlyph({ size: v })} />
          <Slider label={t("traceStudio.left")} value={glyph.x} min={0} max={1000} step={5} onChange={(v) => setGlyph({ x: v })} />
          <Slider label={t("traceStudio.baseline")} value={glyph.y} min={200} max={1200} step={5} onChange={(v) => setGlyph({ y: v })} />
        </div>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          const src = await readPicture(f);
          onChange({ ...item, guide: { ...item.guide, image: { src, x: 0, y: 0, w: 1000, h: 1000, opacity: 0.5 } } });
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <UIButton size="sm" variant="secondary" icon={<Upload className="h-4 w-4" />} onClick={() => fileRef.current?.click()}>
          {image ? t("traceStudio.replacePicture") : t("traceStudio.uploadPicture")}
        </UIButton>
        {image && (
          <IconButton size="sm" label={image.hidden ? t("traceStudio.showGuide") : t("traceStudio.hideGuide")} active={!image.hidden} onClick={() => setImage({ hidden: !image.hidden })}>
            {image.hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </IconButton>
        )}
        {image && (
          <IconButton size="sm" tone="danger" label={t("traceStudio.removePicture")} onClick={() => onChange({ ...item, guide: { ...item.guide, image: undefined } })}>
            <Trash2 className="h-4 w-4" />
          </IconButton>
        )}
      </div>
      {image && (
        <div className="grid grid-cols-2 gap-3">
          <Slider label={t("traceStudio.opacity")} value={image.opacity} min={0.1} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => setImage({ opacity: v })} />
          <Slider label={t("traceStudio.size")} value={image.w} min={300} max={2500} step={10} onChange={(v) => setImage({ w: v, h: v, x: image.x + (image.w - v) / 2, y: image.y + (image.h - v) / 2 })} />
          <Slider label={t("traceStudio.left")} value={image.x} min={-1500} max={1000} step={5} onChange={(v) => setImage({ x: v })} />
          <Slider label={t("traceStudio.top")} value={image.y} min={-1500} max={1000} step={5} onChange={(v) => setImage({ y: v })} />
        </div>
      )}
    </>
  );
}

function DetailsPanel({ item, onChange, onPen, activity, voice }: { item: TraceItem; onChange(i: TraceItem): void; onPen(p: PenSize): void; /** Trace or colour, and the recorder for its spoken name. */ activity: React.ReactNode; voice: React.ReactNode }) {
  const { t } = useT();
  // A colouring item has no stroke numbers or writing grid; "how strict" is how much of each step must be filled.
  const coloring = activityOf(item) === "color";
  return (
    <div className="flex flex-col gap-3">
      <Section title={t("traceStudio.tab.details")}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Field label={t("traceStudio.titleLabel")}>
            <input
              className={`${inputCls} text-xl`}
              value={item.title}
              onChange={(e) => {
                const title = e.target.value;
                const glyph = item.guide?.glyph;
                // The typed guide follows the title until the admin changes it separately.
                const follow = glyph && modeOf(item.kind) === "writing" && (glyph.text === "" || glyph.text === item.title);
                onChange({ ...item, title, guide: follow ? { ...item.guide, glyph: { ...glyph!, text: title } } : item.guide });
              }}
            />
          </Field>
          <Field label={t("traceStudio.kindLabel")}>
            <select className={inputCls} value={item.kind} onChange={(e) => onChange({ ...item, kind: e.target.value as TraceKind })}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`traceStudio.kind.${k}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("traceStudio.script")}>
            <select className={inputCls} value={item.script ?? ""} onChange={(e) => onChange({ ...item, script: (e.target.value || undefined) as TraceItem["script"] })}>
              <option value="khmer">{t("traceStudio.scriptKhmer")}</option>
              <option value="latin">{t("traceStudio.scriptLatin")}</option>
              <option value="">{t("traceStudio.scriptNone")}</option>
            </select>
          </Field>
          {!coloring && (
            <Field label={t("traceStudio.numerals")}>
              <select
                className={inputCls}
                value={item.numerals ?? (item.script === "khmer" ? "khmer" : "latin")}
                onChange={(e) => onChange({ ...item, numerals: e.target.value as TraceItem["numerals"] })}
              >
                <option value="khmer">{t("traceStudio.numeralsKhmer")}</option>
                <option value="latin">{t("traceStudio.numeralsLatin")}</option>
              </select>
            </Field>
          )}
          {!coloring && (
            <Field label={t("traceStudio.grid")}>
              <select className={inputCls} value={item.grid} onChange={(e) => onChange({ ...item, grid: e.target.value as TraceItem["grid"] })}>
                {GRIDS.map((g) => (
                  <option key={g} value={g}>
                    {t(`traceStudio.gridName.${g}`)}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label={t("traceStudio.sensitivity")}>
            <select className={inputCls} value={item.sensitivity} onChange={(e) => onChange({ ...item, sensitivity: e.target.value as Sensitivity })}>
              {(["relaxed", "balanced", "strict"] as Sensitivity[]).map((s) => (
                <option key={s} value={s}>
                  {t(`traceStudio.sens.${s}`)}
                </option>
              ))}
            </select>
          </Field>
          {!coloring && (
            <Field label={t("traceStudio.buildFlow")}>
              <select
                className={inputCls}
                value={item.flow ?? ""}
                onChange={(e) => {
                  const { flow: _f, ...bare } = item;
                  onChange(e.target.value === "guided" ? { ...bare, flow: "guided" } : e.target.value ? { ...bare, flow: "parts" } : bare);
                }}
              >
                <option value="">{t("traceStudio.flowWhole")}</option>
                <option value="parts">{t("traceStudio.flowParts")}</option>
                {item.guided && <option value="guided">{t("artFlow.lesson")}</option>}
              </select>
              <span className="text-xs text-muted">{item.flow === "parts" ? t("traceStudio.flowPartsNote") : t("traceStudio.flowWholeNote")}</span>
            </Field>
          )}
          {!coloring && (
            <div className="flex flex-col gap-2 sm:col-span-2 xl:col-span-1">
              <span className="text-sm font-semibold text-ink">{t("traceStudio.look")}</span>
              {(["thin", "dashed", "dotted", "hideNumbers", "hideArrows"] as (keyof TraceLook)[]).map((key) => (
                <label key={key} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line p-3">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 accent-indigo-600"
                    checked={Boolean(item.look?.[key])}
                    onChange={(e) => {
                      const { [key]: _k, ...rest } = item.look ?? {};
                      const look: TraceLook = e.target.checked ? { ...rest, [key]: true } : rest;
                      onChange({ ...item, look: Object.keys(look).length ? look : undefined });
                    }}
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-sm font-semibold text-ink">{t(`traceStudio.lookName.${key}`)}</span>
                    <span className="text-xs text-muted">{t(`traceStudio.lookNote.${key}`)}</span>
                  </span>
                </label>
              ))}
            </div>
          )}
          {!coloring && (
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line p-3 sm:col-span-2 xl:col-span-1">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-indigo-600"
                checked={Boolean(item.colorAfter)}
                onChange={(e) => {
                  const { colorAfter: _c, ...bare } = item;
                  onChange(e.target.checked ? { ...bare, colorAfter: true, paint: item.paint ?? { steps: [] } } : bare);
                }}
              />
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold text-ink">{t("traceStudio.colorAfter")}</span>
                <span className="text-xs text-muted">{t("traceStudio.colorAfterNote")}</span>
              </span>
            </label>
          )}
          {(coloring || item.colorAfter) && (
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line p-3 sm:col-span-2 xl:col-span-1">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-indigo-600"
                checked={item.paint?.shading === "soft"}
                onChange={(e) => {
                  const { shading: _s, ...rest } = item.paint ?? { steps: [] };
                  onChange({ ...item, paint: { ...rest, steps: rest.steps ?? [], ...(e.target.checked ? { shading: "soft" as const } : {}) } });
                }}
              />
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold text-ink">{t("traceStudio.softColours")}</span>
                <span className="text-xs text-muted">{t("traceStudio.softColoursNote")}</span>
              </span>
            </label>
          )}
          {(coloring || item.colorAfter) && (
            <div className="flex flex-col gap-1.5 sm:col-span-2 xl:col-span-1">
              <span className="text-sm font-semibold text-ink">{t("traceStudio.background")}</span>
              <TextSegment<"none" | Background>
                label={t("traceStudio.background")}
                value={item.paint?.background ?? "none"}
                onChange={(v) => {
                  const { background: _b, ...rest } = item.paint ?? { steps: [] };
                  onChange({ ...item, paint: { ...rest, steps: rest.steps ?? [], ...(v === "none" ? {} : { background: v }) } });
                }}
                options={(["none", ...BACKGROUNDS] as const).map((b) => ({ value: b, label: t(`traceStudio.bg.${b}`) }))}
              />
              <span className="text-xs text-muted">{t("traceStudio.backgroundNote")}</span>
            </div>
          )}
          {(coloring || item.colorAfter) && (
            <div className="flex flex-col gap-1.5 sm:col-span-2 xl:col-span-1">
              <span className="text-sm font-semibold text-ink">{t("traceStudio.linesAfter")}</span>
              <TextSegment<"ink" | "colour" | "fade">
                label={t("traceStudio.linesAfter")}
                value={linesOf(item.paint)}
                onChange={(v) => {
                  const { lines: _l, hideLinesWhenDone: _h, ...rest } = item.paint ?? { steps: [] };
                  onChange({ ...item, paint: { ...rest, steps: rest.steps ?? [], ...(v === "ink" ? {} : { lines: v }) } });
                }}
                options={[
                  { value: "ink", label: t("traceStudio.linesInk") },
                  { value: "colour", label: t("traceStudio.linesColour") },
                  { value: "fade", label: t("traceStudio.linesFade") },
                ]}
              />
              <span className="text-xs text-muted">{t(`traceStudio.lines${{ ink: "Ink", colour: "Colour", fade: "Fade" }[linesOf(item.paint)]}Note`)}</span>
            </div>
          )}
          {coloring && (
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line p-3 sm:col-span-2 xl:col-span-1">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-indigo-600"
                checked={item.paint?.allowFill !== false}
                onChange={(e) => {
                  const { allowFill: _a, ...rest } = item.paint ?? { steps: [] };
                  onChange({ ...item, paint: { ...rest, steps: rest.steps ?? [], ...(e.target.checked ? {} : { allowFill: false }) } });
                }}
              />
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold text-ink">{t("traceStudio.allowFill")}</span>
                <span className="text-xs text-muted">{t("traceStudio.allowFillNote")}</span>
              </span>
            </label>
          )}
          {item.kind === "mark" && (
            <>
              <Field label={t("traceStudio.carrier")}>
                <input
                  className={`${inputCls} text-xl`}
                  lang="km"
                  value={item.carrier?.text ?? ""}
                  onChange={(e) => onChange({ ...item, carrier: e.target.value ? { text: e.target.value, box: item.carrier?.box ?? { x: 150, y: 350, w: 450, h: 450 } } : undefined })}
                />
              </Field>
              <Field label={t("traceStudio.zone")}>
                <select className={inputCls} value={item.zone ?? "around"} onChange={(e) => onChange({ ...item, zone: e.target.value as Zone })}>
                  {ZONES.map((z) => (
                    <option key={z} value={z}>
                      {t(`traceStudio.zoneName.${z}`)}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          )}
          <p className="text-sm text-muted sm:col-span-2 xl:col-span-1">{t(coloring ? "traceStudio.colorNote" : modeOf(item.kind) === "writing" ? "traceStudio.writingNote" : "traceStudio.drawingNote")}</p>
          <div className="flex flex-col gap-1.5 sm:col-span-2 xl:col-span-1"><span className="text-sm font-semibold text-ink">{t("traceStudio.main.voice")}</span><div className="flex">{voice}</div></div>
          <div className="flex flex-col items-start gap-1.5 sm:col-span-2 xl:col-span-1"><span className="text-sm font-semibold text-ink">{t("traceStudio.activity.label")}</span>{activity}</div>
        </div>
      </Section>
      {activityOf(item) === "trace" && <StylePresets item={item} onChange={onChange} onPen={onPen} />}
    </div>
  );
}

function StepsPanel({ draft, onChange, checks, testing, onTest }: { draft: TraceDraft; onChange(d: TraceDraft): void; checks: ReturnType<typeof runChecks>; testing: StepId | null; onTest(s: StepId): void }) {
  const { t } = useT();
  const { plan, item } = draft;
  const print = strokesPrint(item);
  const fallback = defaultPlan(item);

  const setPlan = (steps: StepPlan["steps"]) => onChange({ ...draft, plan: { steps, canDoAt: steps[steps.length - 1]?.id ?? "memory" } });
  const toggle = (id: StepId) => {
    const has = plan.steps.some((s) => s.id === id);
    const rule = plan.steps.find((s) => s.id === id) ?? fallback.steps.find((s) => s.id === id) ?? { id, pass: 60, times: 1 };
    setPlan(has ? plan.steps.filter((s) => s.id !== id) : [...plan.steps, rule].sort((a, b) => ALL_STEPS.indexOf(a.id) - ALL_STEPS.indexOf(b.id)));
  };
  const num = themeSystem.field("sm", "w-16 bg-surface text-sm tabular-nums");

  return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted">{t("traceStudio.stepsNote")}</p>
        <ol className="flex flex-col gap-2">
          {ALL_STEPS.map((id, i) => {
            const rule = plan.steps.find((s) => s.id === id);
            const test = draft.tests[id];
            const fresh = test && test.strokes === print;
            const passed = Boolean(fresh && test.accepted && rule && test.score >= rule.pass);
            return (
              <li
                key={id}
                className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3 ${testing === id ? "border-indigo-400 ring-2 ring-indigo-200 dark:ring-indigo-900" : rule ? "border-line" : "border-dashed border-line opacity-60"} bg-surface`}
              >
                <label className="flex min-w-36 items-center gap-2 text-sm font-semibold text-ink">
                  <input type="checkbox" checked={Boolean(rule)} onChange={() => toggle(id)} className="h-4 w-4 accent-indigo-600" />
                  <span className="text-muted">{i + 1}.</span>
                  {t(`trace.step.${id}`)}
                </label>
                {rule && id !== "watch" && (
                  <span className="flex items-center gap-3 text-xs text-muted">
                    <label className="flex items-center gap-1">
                      {t("traceStudio.bar")}
                      <input type="number" min={0} max={100} value={rule.pass} onChange={(e) => setPlan(plan.steps.map((s) => (s.id === id ? { ...s, pass: Number(e.target.value) } : s)))} className={num} />
                    </label>
                    <label className="flex items-center gap-1">
                      ×
                      <input type="number" min={1} max={5} value={rule.times} onChange={(e) => setPlan(plan.steps.map((s) => (s.id === id ? { ...s, times: Number(e.target.value) } : s)))} className={num} />
                    </label>
                  </span>
                )}
                {rule && (
                  <span className="ml-auto flex items-center gap-2">
                    {plan.canDoAt === id && <UIBadge variant="success">{t(modeOf(item.kind) === "writing" ? "trace.status.canWrite" : "trace.status.canDraw")}</UIBadge>}
                    <span className={`flex items-center gap-1 text-xs font-semibold ${passed ? "text-emerald-700 dark:text-emerald-300" : fresh ? "text-rose-700 dark:text-rose-300" : "text-muted"}`}>
                      {passed ? <Check className="h-4 w-4" /> : fresh ? <AlertCircle className="h-4 w-4" /> : null}
                      {passed ? test!.score : fresh ? (test!.why ? t(`traceStudio.why.${test!.why}`) : t("traceStudio.belowBar", { score: test!.score })) : t("traceStudio.notTested")}
                    </span>
                    <IconButton size="sm" label={t("traceStudio.test")} active={testing === id} disabled={item.strokes.length === 0} onClick={() => onTest(id)}>
                      <Play className="h-4 w-4" />
                    </IconButton>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap items-center gap-2">
          <UIButton size="sm" variant="secondary" onClick={() => onChange({ ...draft, plan: defaultPlan(item) })}>
            {t("traceStudio.resetSteps")}
          </UIButton>
        </div>
        <Section title={t("traceStudio.checksTitle")} defaultOpen aside={allPass(checks) ? t("traceStudio.ready") : t("traceStudio.issues", { count: checks.filter((c) => !c.ok).length })}>
          <ChecksList checks={checks} />
        </Section>
      </div>
  );
}

function ChecksList({ checks }: { checks: ReturnType<typeof runChecks> }) {
  const { t } = useT();
  return (
    <>
      <ul className="flex flex-col gap-1.5 text-sm">
        {checks.map((c) => (
          <li key={c.id} className={`flex items-start gap-2 ${c.ok ? "text-muted" : "text-rose-700 dark:text-rose-300"}`}>
            {c.ok ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
            <span>
              {t(`traceStudio.check.${c.id}`)}
              {!c.ok && c.strokes && c.strokes.length > 0 && ` (${c.strokes.join(", ")})`}
              {!c.ok && c.steps && c.steps.length > 0 && ` (${c.steps.map((s) => t(`trace.step.${s}`)).join(", ")})`}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">{allPass(checks) ? t("traceStudio.allChecksPass") : t("traceStudio.publishLater")}</p>
    </>
  );
}
