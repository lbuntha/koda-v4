import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { Mic, Square, Volume2, X } from "lucide-react";
import { bookAges, noteFor, PAGE_TEXT_SIZES, type PageDesign, type Passage, type PicturePlace, type Sentence } from "./data/passage";
import { layoutBook, pageDesign, type PageText, type SetSentence, type SetToken, widestPage } from "./bookLayout";
import { FIT_GROW, FIT_MAX, FIT_MIN, WORDS_MIN, solveFit, wordsMax } from "./fitPage";
import { FLAT, SPRING, TURNED, angularVelocity, castOf, completes, curlOf, dragAngle, shadeOf, type Dir } from "./pageTurn";
import { drawingRatio, Picture } from "./Picture";
import { isPhoto, photoUrl } from "./photos";
import { BANNER, PORTRAIT } from "./pictureShape";
import { ReadingRecorder } from "./learning";
import { LibraryProgress } from "./progress";
import { minutesToRead, quizOf, type Outcome } from "./session";
import { storyStops, wordsPerPage } from "./pace";
import { StoryPause } from "./StoryPause";
import { canSpeak, say, stop } from "./voice";
import { prefetchBook, prefetchClips, recordingAudioSupported } from "./clips";
import { UIArtIcon, UIReaderFrame, UIReaderPagination, UIReaderToolbar } from "../components/ui";
import { useTheme } from "../context/ThemeContext";
import { useT } from "../lib/i18n";
import { SessionAPI } from "../lib/sync";
import { canRecordVoice, useVoiceNote } from "./voiceNotes";
import { VoiceNoteBar } from "./VoiceNoteBar";

/**
 * A story read as a book: one page at a time, turned by a swipe, the arrows or
 * the ← → keys.
 *
 * The page is deliberately plain — no frame, no card: near-black type straight
 * on the page (light type in dark mode), a book serif for English, one measure of text. Colour is
 * kept for the controls around the page, never the words on it. Emphasis carries
 * meaning: **bold** is a word the quiz will ask about, *italic* is a name. What
 * goes on which page is decided by `bookLayout`, so it can be tested without a
 * screen.
 *
 * Turning is drawn as a page turning: going forward, the page folds away from
 * the spine and the next one is there underneath; going back, the previous page
 * folds in over it. With reduced motion the page simply changes.
 *
 * "I'm ready" sits on the last page. Reaching it is the whole rule: a child who
 * turned every page has seen every sentence, and nothing has to watch the scroll.
 */

const KHMER = "font-['Noto_Sans_Khmer','Khmer_OS','Khmer_MN',sans-serif]";
const SERIF = "font-['Iowan_Old_Style','Palatino_Linotype','Book_Antiqua',Georgia,'Times_New_Roman',serif]";
const round = "grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink transition-colors hover:border-indigo-400 disabled:cursor-not-allowed disabled:opacity-30";

/**
 * Where a line of Khmer may break.
 *
 * Khmer writes without spaces between words, so a run of it offers a browser no
 * break at all and the line runs off the page — which is why wrapping looked
 * like luck: it held only where the browser's own Khmer dictionary happened to
 * find a break, and larger text made the misses obvious. The book already knows
 * where its words end, so it marks each boundary with a zero-width space: an
 * invisible, spaceless "you may break here" that keeps the break on a word.
 */
const KHMER_WORD_BREAK = "\u200B";

/** How far a finger must move sideways before it is a page turn, not a tap. */
const DRAG_START = 8;
const TURN_AT = 60;

const TEXT_KEY = "koda_library_text_v1";
/** Text sizes a reader can step through, as multiples of the page's own size. */
const TEXT_STEPS = [0.85, 1, 1.15, 1.3, 1.5] as const;
const readTextStep = (): number => {
  try {
    const raw = localStorage.getItem(TEXT_KEY);
    const n = raw === null ? NaN : Number(raw);
    return Number.isInteger(n) && n >= 0 && n < TEXT_STEPS.length ? n : 1;
  } catch {
    return 1;
  }
};

const AUTO_TURN_KEY = "koda_library_auto_turn_v1";
/** The breath between the last sentence of a page and the turn to the next. */
const AUTO_TURN_PAUSE_MS = 900;
const readAutoTurn = (): boolean => {
  try {
    return localStorage.getItem(AUTO_TURN_KEY) === "1";
  } catch {
    return false;
  }
};
const ignoreWord = () => undefined;
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/**
 * How tall a page's picture may stand on a phone, before the page's fit factor
 * trims it.
 *
 * Generous, because on a phone the picture is across the page rather than beside
 * the words, and the height is what lets it reach the full width: a 3:4 portrait
 * at the width of a 390pt phone is about 520pt tall, which only fits under a cap
 * of roughly this size. A cap of 30svh held the same picture to a third of the
 * screen's width, marooned in the middle of the page. A wide picture never comes
 * near this — a 2:1 banner at full width is a quarter of the screen — so this
 * only ever governs the tall ones, and the fit factor still shrinks the whole
 * page when the words would not otherwise have room.
 */
const PICTURE_MAX = "65svh";

/**
 * Try a sheet at a handful of sizes straight in the DOM and keep the best.
 *
 * `draw` sets the CSS variables the sheet is sized by and reads how tall the
 * reader's box came out. A turn stacks two sheets in the one box and the taller
 * decides its height, so every other sheet is taken out of layout for the
 * instant of measuring and put back as it was — never painted. The sheet's own
 * turn transform is set aside too, because a browser counts a rotated element's
 * transformed bounds in the box's scroll height, which a page mid-turn would
 * read as overflow. Transitions are off while it runs, or the height read would
 * be the size a change started from.
 * Returns what `measure` returned, or null when there was nothing to measure.
 */
function probeSheet<T>(box: HTMLElement, mine: HTMLElement, show: HTMLElement | null, measure: (root: HTMLElement) => T): T | null {
  const root = mine.querySelector<HTMLElement>("[data-fit-root]");
  if (!root) return null;
  const others = [...box.querySelectorAll<HTMLElement>("[data-book-page]")].filter((s) => s !== mine).flatMap((s) => (s.parentElement && s.parentElement !== show ? [s.parentElement] : []));
  const was = others.map((o) => o.style.display);
  const top = box.scrollTop;
  others.forEach((o) => { o.style.display = "none"; });
  const shown = show?.style.display ?? "";
  if (show) show.style.display = "";
  const cell = mine.parentElement;
  const turned = cell?.style.getPropertyValue("transform") ?? "";
  const turnedPriority = cell?.style.getPropertyPriority("transform") ?? "";
  cell?.style.setProperty("transform", "none", "important");
  box.setAttribute("data-fitting", "");
  try {
    return measure(root);
  } finally {
    if (turned) cell?.style.setProperty("transform", turned, turnedPriority);
    else cell?.style.removeProperty("transform");
    others.forEach((o, i) => { o.style.display = was[i]; });
    if (show) show.style.display = shown === "" ? "none" : shown;
    box.removeAttribute("data-fitting");
    box.scrollTop = top;
  }
}

/** Solve now, again when the box or the page's own content changes size, and once fonts have settled. */
function useResolve(box: RefObject<HTMLElement | null>, sheet: RefObject<HTMLElement | null>, solve: () => void) {
  useEffect(() => {
    const el = box.current;
    const mine = sheet.current;
    if (!el || !mine || typeof ResizeObserver === "undefined") return;
    // A rotated phone, a shown keyboard — the box changing size — and the page's
    // own content changing size inside a box that has not moved: a web font
    // arriving and re-flowing the words, a picture landing. Solving waits for the
    // next frame so the observer is never asked to react to its own probing.
    let frame = 0;
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(solve);
    };
    const watch = new ResizeObserver(later);
    watch.observe(el);
    if (mine.firstElementChild) watch.observe(mine.firstElementChild);
    void document.fonts?.ready.then(later);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, [sheet, box, solve]);
}

/**
 * How much of its own size a sheet's picture is drawn at, given the book's words.
 *
 * Every sheet solves itself the moment it mounts or changes page, in a layout
 * effect — before the browser paints, with one React render — so a page turned
 * to arrives already fitted rather than at the last page's size and corrected
 * when the turn lands. The words are not the sheet's to size: they are set once
 * for the whole book (`useBookWords`), so what a page gives up to fit is its
 * picture. A reader who has asked for text bigger than the page's own size is
 * taken at their word: nothing shrinks it back, and the page scrolls instead.
 */
function useSheetFit(sheet: RefObject<HTMLElement | null>, box: RefObject<HTMLElement | null>, scale: number, words: number, index: number): number {
  const [fit, setFit] = useState(FIT_MAX);
  const enlarged = scale > 1;
  const solve = useCallback(() => {
    const el = box.current;
    const mine = sheet.current;
    if (!el || !mine) return;
    if (enlarged) {
      setFit(FIT_MAX);
      return;
    }
    const best = probeSheet(el, mine, null, (root) => {
      const draw = (f: number) => {
        root.style.setProperty("--fit", String(f));
        root.style.setProperty("--wfit", String(words));
        return el.scrollHeight;
      };
      const found = solveFit(draw, el.clientHeight);
      draw(found);
      return found;
    });
    if (best !== null) setFit(best);
  }, [sheet, box, enlarged, words]);
  useLayoutEffect(solve, [solve, index]);
  useResolve(box, sheet, solve);
  return fit;
}

/**
 * The size the whole book's words are set at: the largest at which the page with
 * the most to say still fits, with its picture at its smallest. Measured on a
 * copy of that page that exists only for the instant it measures — mounted out of
 * layout, read, and removed again, all before the browser paints — so the type is
 * the same on every page, is known before the first one is drawn, and no second
 * copy of a page's words is ever left in the document.
 *
 * `of` is whatever the copy was made from; a new one measures again.
 */
function BookWordsProbe({ index, count, box, scale, band, of, onWords, children }: { band: string; index: number; count: number; box: RefObject<HTMLElement | null>; scale: number; of: unknown; onWords(words: number): void; children: ReactNode }) {
  const cell = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [measuring, setMeasuring] = useState(true);
  // What it measures changed: the page it copies, the reader's size, the book itself.
  useLayoutEffect(() => setMeasuring(true), [index, scale, of]);
  useLayoutEffect(() => {
    if (!measuring) return;
    const el = box.current;
    const mine = sheet.current;
    if (el && mine) {
      const found = probeSheet(el, mine, cell.current, (root) => {
        const draw = (fit: number) => (w: number) => {
          root.style.setProperty("--fit", String(fit));
          root.style.setProperty("--wfit", String(w));
          return el.scrollHeight;
        };
        const least = scale > 1 ? 1 : solveFit(draw(FIT_MIN), el.clientHeight, WORDS_MIN, 1);
        if (least < 1) return least;
        // Room to spare: the words grow. The fullest page's picture gives up a little
        // for it and no more (`FIT_GROW`), taken as at least as tall as it is wide. The
        // reader's own size is left out, or "smaller" would only be grown back.
        root.style.setProperty("--shape", String(Math.min(1, Number(root.style.getPropertyValue("--shape")) || 1)));
        const grow = draw(FIT_GROW);
        return solveFit((w) => grow(w / scale), el.clientHeight, 1, wordsMax(band, el.clientWidth));
      });
      if (found !== null) onWords(found);
    }
    setMeasuring(false);
  }, [measuring, box, scale, band, onWords]);
  // The box changing size, and fonts arriving to re-flow every line.
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let frame = 0;
    const later = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setMeasuring(true));
    };
    const watch = new ResizeObserver(later);
    watch.observe(el);
    void document.fonts?.ready.then(later);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, [box]);
  if (!measuring) return null;
  return (
    <div ref={cell} style={{ display: "none" }} aria-hidden="true" inert className="relative col-start-1 row-start-1 bg-surface">
      <Sheet index={index} count={count} sheetRef={sheet}>{children}</Sheet>
    </div>
  );
}

/** One page of the book, fitted to the reader's box on its own. */
function FittedSheet({ index, count, box, scale, words, children }: { index: number; count: number; box: RefObject<HTMLElement | null>; scale: number; words: number; children(fit: number): ReactNode }) {
  const sheet = useRef<HTMLDivElement>(null);
  const fit = useSheetFit(sheet, box, scale, words, index);
  return <Sheet index={index} count={count} sheetRef={sheet}>{children(fit)}</Sheet>;
}

/** Match the audio clock to an approved word; old/manual clips use a duration-weighted fallback. */
export function spokenWordAt(sentence: Pick<Sentence, "words" | "audioCues">, elapsedMs: number, durationMs?: number): number | null {
  const cues = sentence.audioCues;
  if (cues?.length === sentence.words.length) {
    const exact = cues.findIndex((cue) => elapsedMs >= cue.startMs && elapsedMs < cue.endMs);
    return exact >= 0 ? exact : null;
  }
  if (!durationMs || durationMs <= 0 || elapsedMs < 0 || elapsedMs >= durationMs || !sentence.words.length) return null;
  const weights = sentence.words.map((word) => Math.max(1, [...word.replace(/[^\p{L}\p{N}]/gu, "")].length));
  const target = (elapsedMs / durationMs) * weights.reduce((sum, weight) => sum + weight, 0);
  let cursor = 0;
  for (let i = 0; i < weights.length; i++) {
    cursor += weights[i];
    if (target < cursor) return i;
  }
  return weights.length - 1;
}

interface Turn { dir: Dir; from: number; to: number }

/** The page on screen, as an author's controls in the preview see it. */
export interface ReaderPage {
  /** 1-based story page. */
  n: number;
  /** Its sentences, in order: what a page choice is written against. */
  ids: string[];
  text: PageText;
  design: PageDesign;
  at: PicturePlace;
}

export function BookReader({ book, onBack, onReady, preview = false, pageControls, reread, startPage = 0, onPage, hold = false, leave = 0, asCard = false }: {
  book: Passage; onBack(): void; preview?: boolean;
  /** Read to the end. `early`: questions already answered between the pages, so they are not asked again. */
  onReady(early: Outcome[]): void;
  reread?: { sentenceId: string | null; highlight: boolean };
  /** Open at this page (0 = the cover): where the child left off. */
  startPage?: number;
  /** Told each page the child turns to (not while they record their voice). */
  onPage?(page: number): void;
  /** Something covers the book: stop reading aloud. */
  hold?: boolean;
  /** Raise it to leave the book from outside, as Back does: a voice note not sent yet is asked about first. */
  leave?: number;
  /** A book held up in a scene: its controls are a close button and one "Aa". */
  asCard?: boolean;
  /**
   * Controls for the page on screen, drawn under the toolbar — the studio's
   * preview sets each page's text there and sees it change in place. Called with
   * null on the cover. A child's reader never passes it.
   */
  pageControls?: (page: ReaderPage | null) => ReactNode;
}) {
  const { theme, toggleTheme } = useTheme();
  const { t } = useT();
  const quizSize = useMemo(() => quizOf(book).length, [book]);
  const hasQuiz = quizSize > 0;
  const pages = useMemo(() => layoutBook(book), [book]);
  const [readingHelp, setReadingHelp] = useState(false);
  const [helpDetail, setHelpDetail] = useState<"why" | "recap" | null>(null);
  const helpDialog = useRef<HTMLDialogElement>(null);
  const helpTitle = useId();
  useLayoutEffect(() => {
    const dialog = helpDialog.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, [helpDetail]);
  const reduce = useReducedMotion() ?? false;
  const km = book.language === "km";
  const sentenceId = reread?.sentenceId;
  const evidence = reread?.highlight ? sentenceId : undefined;
  const firstPage = sentenceId ? pages.story.findIndex((story) => story.some(({ sentence }) => sentence.id === sentenceId)) + 1 : Math.max(0, Math.min(pages.count - 1, startPage));
  const [page, setPageState] = useState(firstPage);
  const [turning, setTurning] = useState<Turn | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [playingWord, setPlayingWord] = useState<{ sentence: string; index: number } | null>(null);
  const [reading, setReading] = useState(false);
  const [pageAudio, setPageAudio] = useState<"idle" | "preparing" | "ready" | "failed">("idle");
  // Bumped when a grown-up taps a speaker that could not download its recording.
  const [audioAttempt, setAudioAttempt] = useState(0);
  // Whether this browser can play the recording format at all — probed once a
  // page actually has recordings, never on a book without them.
  const [audioSupported, setAudioSupported] = useState(true);
  // Set when a page was asked to read aloud and nothing came out of it.
  const [silent, setSilent] = useState(false);
  const [peek, setPeek] = useState<string | null>(null);
  const [peekMeaningOpen, setPeekMeaningOpen] = useState(false);
  const [peekAnchor, setPeekAnchor] = useState<HTMLElement | null>(null);
  const [peekPosition, setPeekPosition] = useState<{ left: number; top: number; side: "top" | "bottom" | "left" | "right" } | null>(null);
  const peekRef = useRef<HTMLDivElement>(null);
  const [textStep, setTextStepState] = useState(readTextStep);
  // Read to the end: when a page's recording finishes, turn and read the next.
  const [autoTurn, setAutoTurnState] = useState(readAutoTurn);
  const autoTurnRef = useRef(autoTurn);
  autoTurnRef.current = autoTurn;
  // "Read to my grown-ups": only a child's own session can send, never a preview.
  const [canRecord] = useState(() => !preview && !reread && Boolean(SessionAPI.current()?.learnerId) && canRecordVoice());
  const voice = useVoiceNote(book, page);
  const recording = voice.stage === "recording" || voice.stage === "asking";
  const recordingRef = useRef(recording);
  recordingRef.current = recording;
  // Where the child was going when they tried to leave with a reading unsent.
  const [leaving, setLeaving] = useState<null | (() => void)>(null);
  /** Leave the book — unless there is a reading to send first, which asks. */
  const leaveBy = (go: () => void) => {
    if (!canRecord || !voice.unsent) return go();
    if (recording) voice.stop();
    setLeaving(() => go);
  };
  useEffect(() => {
    // Sent or thrown away from the strip itself: nothing left to ask about.
    if (leaving && !voice.unsent) setLeaving(null);
  }, [leaving, voice.unsent]);
  // The cover settles in once, when the book is opened — not every time a
  // reader turns back to it.
  const [opened, setOpened] = useState(firstPage !== 0);
  const run = useRef(0);
  const pageRef = useRef(firstPage);
  const turnRef = useRef<Turn | null>(null);
  const spring = useRef<{ stop(): void } | null>(null);
  const bookEl = useRef<HTMLElement>(null);
  const scrollEl = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ x: number; y: number; id: number; dragging: boolean; turn: Turn | null; lastX: number; lastT: number; vx: number } | null>(null);
  const swallowClick = useRef(false);
  const last = pages.count - 1;
  const pageSentences = useMemo(() => page > 0 ? pages.story[page - 1] ?? [] : [], [page, pages]);
  const design = pageDesign(pageSentences);
  const hasPageHelp = Boolean(design.why?.trim() || design.recap?.trim()) ||
    pageSentences.some(({ tokens }) => tokens.some(({ word }) => noteFor(book, word)?.meaning?.trim()));
  useLayoutEffect(() => {
    if (!evidence || page !== firstPage) return;
    const frame = requestAnimationFrame(() => {
      const scroller = scrollEl.current;
      const hint = scroller?.querySelector("[data-reread-evidence]");
      if (!scroller || !hint) return;
      const viewport = scroller.getBoundingClientRect();
      const target = hint.getBoundingClientRect();
      if (target.top < viewport.top || target.bottom > viewport.bottom) {
        scroller.scrollTop += target.top - viewport.top;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [evidence, firstPage, page]);
  const pageAudioIds = useMemo(
    () => pageSentences.map((item) => item.sentence.audio).filter((id): id is string => Boolean(id)),
    [pageSentences],
  );
  const pageRecorded = pageSentences.length > 0 && pageAudioIds.length === pageSentences.length;
  // The read-through, in the learning log. An author's preview is marked, as the quiz marks it.
  // Keyed by the book's identity, not the object: an author changing a page's
  // text in the preview is still the same read-through, not a new one.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const record = useMemo(() => new ReadingRecorder(book, pages.count, preview ? "preview" : "picker", undefined, {
    words: wordsPerPage(pages.story),
    read: startPage > 0 ? LibraryProgress.get(book.id, book.rev)?.read : undefined,
    quiz: hasQuiz,
  }), [book.id, book.rev, pages.count, preview]);
  /* Between two pages: a question about the story, or a kind word to a child who only turns them.
     Never in an author's preview, nor when a child looks back from the questions. */
  const stops = useMemo(() => (preview || reread ? new Map() as ReturnType<typeof storyStops> : storyStops(book, pages.story)), [book, pages, preview, reread]);
  const [pauseAt, setPauseAt] = useState<{ page: number; go(): void } | null>(null);
  const passed = useRef(new Set<number>());
  const early = useRef<Outcome[]>([]);
  const slowed = useRef(0);
  /** Whether something is to be said before going on from this page. `go` goes on. */
  const pausesFor = (go: () => void, reading = false): boolean => {
    if (preview || reread || recordingRef.current) return false;
    const from = pageRef.current;
    const ask = stops.has(from) && !passed.current.has(from);
    if (!reading && record.hurrying() && slowed.current < 2) {
      slowed.current += 1;
      record.forgive();
      setPauseAt({ page: 0, go });
      return true;
    }
    if (!ask) return false;
    setPauseAt({ page: from, go });
    return true;
  };
  useEffect(() => {
    if (reread) return;
    record.start();
    // Opened where they left off: the log counts from that page, not the cover.
    if (startPage > 0) record.turnTo(pageRef.current);
    return () => record.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the page it was opened at, once
  }, [record, reread]);

  useLayoutEffect(() => {
    if (!peek || !peekAnchor || !peekRef.current) return;
    const place = () => {
      const anchor = peekAnchor.getBoundingClientRect();
      const bubble = peekRef.current?.getBoundingClientRect();
      if (!bubble) return;
      const gap = 12;
      const pad = 12;
      const fitsBelow = anchor.bottom + gap + bubble.height <= window.innerHeight - pad;
      const fitsAbove = anchor.top - gap - bubble.height >= pad;
      const fitsRight = anchor.right + gap + bubble.width <= window.innerWidth - pad;
      const fitsLeft = anchor.left - gap - bubble.width >= pad;
      const side: "top" | "bottom" | "left" | "right" = fitsBelow ? "bottom" : fitsAbove ? "top" : fitsRight ? "right" : fitsLeft ? "left" : "bottom";
      let left = anchor.left + anchor.width / 2 - bubble.width / 2;
      let top = anchor.bottom + gap;
      if (side === "top") top = anchor.top - gap - bubble.height;
      if (side === "right") { left = anchor.right + gap; top = anchor.top + anchor.height / 2 - bubble.height / 2; }
      if (side === "left") { left = anchor.left - gap - bubble.width; top = anchor.top + anchor.height / 2 - bubble.height / 2; }
      setPeekPosition({ left: Math.max(pad, Math.min(window.innerWidth - bubble.width - pad, left)), top: Math.max(pad, Math.min(window.innerHeight - bubble.height - pad, top)), side });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [peek, peekAnchor, peekMeaningOpen]);

  // The turning sheet, driven by a finger or a spring. Shade, cast shadow and
  // curl all follow its angle, so they can never disagree with it.
  const angle = useMotionValue(FLAT);
  const shade = useTransform(angle, shadeOf);
  const cast = useTransform(angle, castOf);
  const curl = useTransform(angle, curlOf);

  // The one place a page actually changes, however the turn was made — a
  // button, the arrow keys, a completed swipe, or "read to me" advancing on
  // its own. Every call site already checked this is a real change before
  // reaching it, so a page counts once and never for a swipe let go of halfway
  // through. It is silent: a child reads in quiet.
  const setPage = (p: number) => {
    pageRef.current = p;
    record.turnTo(p);
    setPageState(p);
    if (!preview && !reread) LibraryProgress.keepPage(book.id, book.rev, p, undefined, record.pagesRead());
    if (!recordingRef.current) onPage?.(p);
    setHelpDetail(null);
    setOpened(true);
    setSilent(false);
    if (scrollEl.current) scrollEl.current.scrollTop = 0;
  };
  const setTextStep = (n: number) => {
    const next = Math.max(0, Math.min(TEXT_STEPS.length - 1, n));
    setTextStepState(next);
    try {
      localStorage.setItem(TEXT_KEY, String(next));
    } catch {
      /* a remembered size is a convenience */
    }
  };

  const toggleAutoTurn = () => {
    const next = !autoTurn;
    setAutoTurnState(next);
    try {
      localStorage.setItem(AUTO_TURN_KEY, next ? "1" : "0");
    } catch {
      /* a remembered choice is a convenience */
    }
  };
  // Any page with a recording makes auto turn worth offering.
  const bookRecorded = useMemo(() => pages.story.some((pg) => pg.length > 0 && pg.every((s) => s.sentence.audio)), [pages]);

  useEffect(() => {
    if (!preview) LibraryProgress.set(book.id, { stage: "read", rev: book.rev });
  }, [book, preview]);
  // The next pages' pictures, and the last one's, are fetched, decoded and
  // measured before anyone turns to them, so a page arrives whole.
  useEffect(() => {
    for (const key of [page, page + 1, page - 2].map((i) => pages.pictures[i])) if (key) void warmPicture(key);
  }, [page, pages]);
  // Have the first recording ready before a phone tap. This keeps playback in
  // the browser's user-gesture window and lets the same audio element continue
  // through every recorded sentence on the page.
  useEffect(() => {
    void prefetchBook(book);
  }, [book]);
  useEffect(() => {
    if (!pageRecorded) {
      setPageAudio("idle");
      return;
    }
    if (!recordingAudioSupported()) {
      setAudioSupported(false);
      setPageAudio("failed");
      return;
    }
    setAudioSupported(true);
    let live = true;
    setPageAudio("preparing");
    // Whatever arrives can be heard. Holding the whole page back until the last
    // clip lands means one recording stuck behind a bad connection silences the
    // four that are already on the device — and on this connection something is
    // always stuck.
    void prefetchClips(pageAudioIds, ({ ready }) => {
      if (live && ready > 0) setPageAudio("ready");
    }).then(({ ready }) => {
      if (live) setPageAudio(ready > 0 ? "ready" : "failed");
    });
    return () => { live = false; };
  }, [pageAudioIds, pageRecorded, audioAttempt]);
  useEffect(() => () => { run.current++; stop(); spring.current?.stop(); }, []);

  const hush = () => {
    run.current++;
    stop();
    setReading(false);
    setPlaying(null);
    setPlayingWord(null);
  };

  useEffect(() => {
    if (hold) hush();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when it is covered
  }, [hold]);
  useEffect(() => {
    if (leave > 0) leaveBy(onBack);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once each time it is raised
  }, [leave]);

  /** Put the sheet down: the turn is over, whichever way it went. */
  const land = (t: Turn) => {
    if (turnRef.current !== t) return;
    spring.current?.stop();
    spring.current = null;
    turnRef.current = null;
    setTurning(null);
    angle.set(FLAT);
  };

  /** Lift a sheet to go to page `to`. A turn still in flight is finished first. */
  const begin = (to: number, keepReading = false): Turn | null => {
    const inFlight = turnRef.current;
    if (inFlight) land(inFlight);
    const from = pageRef.current;
    const next = Math.max(0, Math.min(last, to));
    if (next === from) return null;
    if (!keepReading && next === from + 1 && pausesFor(() => { passed.current.add(from); turn(next); })) {
      hush();
      return null;
    }
    if (!keepReading) hush();
    setPeek(null);
    setPeekAnchor(null);
    setPeekPosition(null);
    if (reduce) {
      setPage(next);
      return null;
    }
    const t: Turn = { dir: next > from ? 1 : -1, from, to: next };
    turnRef.current = t;
    setTurning(t);
    angle.set(t.dir === 1 ? FLAT : TURNED);
    return t;
  };

  /** Let go of the sheet: the spring carries it over, or lets it fall back. */
  const release = (t: Turn, finish: boolean, velocity = 0) => {
    if (finish) setPage(t.to);
    const target = (t.dir === 1) === finish ? TURNED : FLAT;
    spring.current = animate(angle, target, { ...SPRING, velocity, onComplete: () => land(t) });
  };

  const turn = (to: number, keepReading = false) => {
    const t = begin(to, keepReading);
    if (t) release(t, true);
  };

  // ← and → turn the page, unless someone is typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (helpDialog.current?.open || pauseAt) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (reread && e.key === "Escape") {
        e.preventDefault();
        onBack();
        return;
      }
      if (e.key === "ArrowRight") turn(pageRef.current + 1);
      else if (e.key === "ArrowLeft") turn(pageRef.current - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /**
   * Read the current page aloud, using recordings while Koda's voice is off.
   *
   * With auto turn on, a page read to its end turns by itself and the next one
   * is read too, until the last page or a page without its recordings. Any turn
   * the child makes, or a tap on the speaker, stops it: both bump `run`.
   */
  const readPage = async () => {
    if (reading) return hush();
    let current = pageRef.current;
    if (current < 1 || current > pages.story.length) return;
    const mine = ++run.current;
    setReading(true);
    setSilent(false);
    setPeek(null);
    setPeekAnchor(null);
    setPeekPosition(null);
    for (;;) {
      record.readAloud();
      let spoke = false;
      for (const s of pages.story[current - 1]) {
        if (run.current !== mine) return;
        if (!s.sentence.audio) continue;
        setPlaying(s.sentence.id);
        const played = await say(s.sentence.text, book.language, s.sentence.audio, (elapsedMs, durationMs) => {
          if (run.current !== mine || elapsedMs === null) return setPlayingWord(null);
          const index = spokenWordAt(s.sentence, elapsedMs, durationMs);
          setPlayingWord(index === null ? null : { sentence: s.sentence.id, index });
        });
        // Every sentence is tried, whatever the last one reported. One sentence
        // wrongly called a failure must never cost a child the rest of the page.
        spoke = spoke || played;
      }
      if (run.current !== mine) return;
      if (!spoke) {
        setSilent(true);
        break;
      }
      const next = pages.story[current];
      if (!autoTurnRef.current || !next?.length || !next.every((s) => s.sentence.audio)) break;
      setPlaying(null);
      setPlayingWord(null);
      await pause(AUTO_TURN_PAUSE_MS);
      if (run.current !== mine || !autoTurnRef.current) break;
      const on = current + 1;
      if (pausesFor(() => { passed.current.add(current); turn(on); void readPage(); }, true)) break;
      current = on;
      turn(current, true);
    }
    if (run.current === mine) {
      setPlaying(null);
      setPlayingWord(null);
      setReading(false);
    }
  };

  const tapWord = (w: string, target?: HTMLElement) => {
    if (!w) return;
    if (reading) hush();
    record.tapWord(w);
    setPeek(w);
    setPeekMeaningOpen(false);
    setPeekAnchor(target ?? null);
    setPeekPosition(null);
    hear(w);
  };
  const hear = (w: string) => {
    const clip = book.wordAudio?.[w] ?? book.wordAudio?.[w.toLowerCase()];
    if ((clip || canSpeak(book.language)) && !(book.noRecording ?? []).includes(w)) void say(w, book.language, clip);
  };

  // A finger on the page. Past a few pixels sideways it takes hold of the sheet —
  // left lifts this page, right brings the last one back — and the sheet follows
  // it. Anything shorter, or mostly up and down, stays a tap or a scroll.
  const width = () => bookEl.current?.getBoundingClientRect().width || 360;
  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    gesture.current = { x: e.clientX, y: e.clientY, id: e.pointerId, dragging: false, turn: null, lastX: e.clientX, lastT: e.timeStamp, vx: 0 };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x;
    if (!g.dragging) {
      if (Math.abs(dx) < DRAG_START || Math.abs(dx) < Math.abs(e.clientY - g.y)) return;
      g.dragging = true;
      try {
        (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      } catch {
        /* a pointer the browser no longer tracks: the drag still works without capture */
      }
      g.turn = reduce ? null : begin(pageRef.current + (dx < 0 ? 1 : -1));
    }
    const dt = e.timeStamp - g.lastT;
    if (dt > 0) g.vx = (e.clientX - g.lastX) / dt;
    g.lastX = e.clientX;
    g.lastT = e.timeStamp;
    if (g.turn) angle.set(dragAngle(g.turn.dir, dx, width()));
  };
  const onPointerEnd = (e: ReactPointerEvent) => {
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.id !== e.pointerId || !g.dragging) return;
    swallowClick.current = true;
    const dx = e.clientX - g.x;
    const w = width();
    if (g.turn) release(g.turn, completes(g.turn.dir, dx, g.vx, w), angularVelocity(g.vx, w));
    // Reduced motion: no sheet to hold, so a long enough swipe simply turns.
    else if (reduce && Math.abs(dx) >= TURN_AT) turn(pageRef.current + (dx < 0 ? 1 : -1));
  };

  const peekNote = peek ? noteFor(book, peek) : undefined;
  const peekMeaning = peekNote?.meaning?.trim();
  const peekPic = peek ? book.pictures[peek.toLowerCase()] ?? book.pictures[peek] : undefined;
  const peekClip = peek && !(book.noRecording ?? []).includes(peek)
    ? book.wordAudio?.[peek] ?? book.wordAudio?.[peek.toLowerCase()] : undefined;
  const scale = TEXT_STEPS[textStep];
  // The words are one size for the whole book, set by its fullest page; each
  // page's picture then fits whatever room its own page has left (see FittedSheet).
  const [words, setWords] = useState(1);
  const widest = useMemo(() => widestPage(pages), [pages]);
  const sheet = (i: number) => (
    <FittedSheet index={i} count={pages.count} box={scrollEl} scale={scale} words={words}>
      {(fit) => i === 0 ? <TitlePage book={book} km={km} fit={fit} intro={!opened && !reduce} /> : (
        <StoryPage book={book} sentences={pages.story[i - 1]} picture={pages.pictures[i - 1]} at={pages.places[i - 1]} text={pages.texts[i - 1]} stepStart={pages.stepStarts[i - 1]} scale={scale} fit={fit} words={words} playing={playing} playingWord={playingWord} peek={peek} onWord={tapWord} end={i === last} readingHelp={readingHelp} evidence={evidence} />
      )}
    </FittedSheet>
  );
  /*
   * What went wrong with the sound, for whoever is looking into it.
   *
   * This goes to the console, not the page: the page belongs to a child reading
   * a story, and "check the silent switch" is neither their problem nor their
   * language. The three cases stay apart because the answer to each is
   * different — a browser that cannot play the format, a recording that never
   * arrived, and bytes the device would not play once it had them.
   */
  const trouble = !pageRecorded ? null
    : pageAudio === "failed" && !audioSupported ? "this browser cannot play AAC-in-MP4"
    : pageAudio === "failed" ? "the recordings for this page did not download"
    : silent ? "the device would not play a recording it has — a damaged clip, a muted device, or a tap that came too late to count as a gesture"
    : null;
  useEffect(() => {
    if (trouble) console.warn(`[koda-library] page ${pageRef.current} of “${book.title}” will not read aloud: ${trouble}`);
  }, [trouble, book.title]);

  // While a sheet turns, two pages are on the table: the one lying flat beneath,
  // and the one in the air. Forward, the page in view is the one that lifts.
  const under = turning ? (turning.dir === 1 ? turning.to : turning.from) : page;
  const over = turning ? (turning.dir === 1 ? turning.from : turning.to) : null;

  return (
    <UIReaderFrame
      contentRef={scrollEl}
      progress={last > 0 ? page / last : 1}
      toolbar={<UIReaderToolbar
        asCard={asCard}
        onBack={() => leaveBy(onBack)}
        backLabel={reread ? t("reader.backToQuiz") : undefined}
        onSmallerText={() => setTextStep(textStep - 1)}
        onLargerText={() => setTextStep(textStep + 1)}
        smallerDisabled={textStep === 0}
        largerDisabled={textStep === TEXT_STEPS.length - 1}
        audio={pageRecorded ? {
          playing: reading,
          // A download that failed can be tried again; a browser that cannot play the format cannot.
          // Mid-read (auto turn lands on a page still preparing) it must stay a stop button.
          // Koda's voice would end up in the child's recording, so it waits until they stop.
          disabled: reading ? false : recording || (pageAudio === "failed" ? !audioSupported : pageAudio !== "ready"),
          disabledTitle: pageAudio === "failed" ? t("reader.cannotPlay") : t("reader.preparingAudio"),
          retryTitle: pageAudio === "failed" && audioSupported ? t("reader.audioRetry") : undefined,
          onToggle: () => (pageAudio === "failed" ? setAudioAttempt((n) => n + 1) : void readPage()),
        } : undefined}
        autoTurn={bookRecorded ? { on: autoTurn, onToggle: toggleAutoTurn } : undefined}
        dark={theme === "dark"}
        onToggleDark={toggleTheme}
      >
        {canRecord && (
          <button
            type="button"
            onClick={() => {
              if (recording) return voice.stop();
              hush();
              void voice.start();
            }}
            aria-pressed={recording}
            aria-label={recording ? t("reader.voice.stop") : t("reader.voice.record")}
            title={recording ? t("reader.voice.stop") : t("reader.voice.record")}
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition-[background-color,color,transform] duration-150 active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 motion-reduce:transition-none [&>svg]:h-[1.15rem] [&>svg]:w-[1.15rem] ${recording ? "bg-rose-600 text-white" : "text-ink hover:bg-surface-muted"}`}
          >
            {recording ? <Square aria-hidden="true" className="fill-current" /> : <Mic aria-hidden="true" />}
          </button>
        )}
      </UIReaderToolbar>}
      controls={(() => {
        const story = pages.story[page - 1];
        const authoring = pageControls?.(story ? { n: page, ids: story.map((s) => s.sentence.id), text: pages.texts[page - 1], design, at: pages.places[page - 1] } : null);
        const help = hasPageHelp && (
          <div data-reader-help className="flex min-w-0 flex-wrap items-center gap-1.5 pb-1">
            <button type="button" aria-pressed={readingHelp}
              onClick={() => {
                setReadingHelp(!readingHelp);
                setPeek(null);
                setPeekAnchor(null);
                setPeekPosition(null);
              }}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-sm font-semibold text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 aria-pressed:border-indigo-300 aria-pressed:bg-indigo-100 aria-pressed:text-indigo-900 dark:aria-pressed:bg-indigo-950 dark:aria-pressed:text-indigo-100"
            >
              <UIArtIcon id="kit-help" className="h-6 w-6" />
              {t("reader.readingHelp")}
            </button>
            {readingHelp && (["why", "recap"] as const).map((kind) => design[kind]?.trim() && (
              <button key={kind} type="button" aria-haspopup="dialog"
                onClick={() => { hush(); setHelpDetail(kind); }}
                className="min-h-10 rounded-full px-3 text-sm font-semibold text-indigo-700 hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-indigo-200"
              >
                {t(`reader.help.${kind}`)}
              </button>
            ))}
          </div>
        );
        const reading = canRecord && voice.stage !== "idle" ? (
          <VoiceNoteBar
            voice={voice}
            leaving={leaving ? {
              sendAndLeave: () => void voice.send().then((sent) => { if (sent) { setLeaving(null); leaving(); } }),
              leave: () => { const go = leaving; setLeaving(null); voice.discard(); go(); },
              stay: () => setLeaving(null),
            } : undefined}
          />
        ) : null;
        return authoring || reading || help ? <div className="grid gap-2">{help}{authoring}{reading}</div> : undefined;
      })()}
      footer={<UIReaderPagination
        page={page}
        pageCount={pages.count}
        storyPageCount={pages.story.length}
        onPrevious={() => turn(page - 1)}
        onNext={() => turn(page + 1)}
        onComplete={() => {
          const finish = () => leaveBy(() => { hush(); record.finish(); onReady(early.current); });
          if (pausesFor(finish)) hush();
          else finish();
        }}
        // A book with no questions has nothing to check: the last page just finishes it.
        completeLabel={reread ? t("reader.continueQuiz") : hasQuiz ? undefined : t("reader.finishBook")}
        // An invitation, not a count: "20 questions" is a wall to a child who has just finished a story.
        completeHint={hasQuiz && !reread ? t("reader.quizInvite") : undefined}
        completeArt={hasQuiz ? "kit-star" : "kit-party"}
      />}
    >
      <section
        ref={bookEl}
        aria-roledescription="book"
        aria-label={book.title}
        className="relative grid min-h-full touch-pan-y select-none overflow-hidden font-normal text-neutral-900 [perspective:2000px] dark:text-neutral-100"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={(e) => {
          if (!swallowClick.current) return;
          swallowClick.current = false;
          e.stopPropagation();
          e.preventDefault();
        }}
      >
        {widest !== null && (
          <BookWordsProbe band={book.band} index={widest} count={pages.count} box={scrollEl} scale={scale} of={pages} onWords={setWords}>
            <StoryPage book={book} sentences={pages.story[widest - 1]} picture={pages.pictures[widest - 1]} at={pages.places[widest - 1]} text={pages.texts[widest - 1]} stepStart={pages.stepStarts[widest - 1]} scale={scale} fit={FIT_MIN} words={1} playing={null} playingWord={null} peek={null} onWord={ignoreWord} end={widest === last} />
          </BookWordsProbe>
        )}
        {/* Each sheet keeps its key through a turn, so the page being lifted is the very one that was lying there. */}
        {(over === null ? [under] : [under, over]).map((i) => {
          const lifted = i === over;
          const hidden = (over !== null && (lifted ? over !== page : over === page)) || undefined;
          return (
            <motion.div
              key={i}
              aria-hidden={hidden}
              inert={hidden}
              style={lifted ? { rotateY: angle, skewY: curl, willChange: "transform" } : { rotateY: 0, skewY: 0, willChange: "auto" }}
              className={`relative col-start-1 row-start-1 bg-surface ${lifted ? "z-10 origin-left [backface-visibility:hidden] [transform-style:preserve-3d]" : ""}`}
            >
              {sheet(i)}
              {over !== null && (lifted
                ? <motion.div aria-hidden="true" style={{ opacity: shade }} className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_left,rgba(0,0,0,.5),rgba(0,0,0,.08)_45%,rgba(255,255,255,.06))]" />
                : <motion.div aria-hidden="true" style={{ opacity: cast }} className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(0,0,0,.55),rgba(0,0,0,.12)_22%,transparent_55%)]" />)}
            </motion.div>
          );
        })}
      </section>

      {pauseAt && (
        <StoryPause
          key={pauseAt.page}
          question={stops.get(pauseAt.page)}
          language={book.language}
          canListen={pageRecorded && pageAudio === "ready"}
          onAnswered={(first) => {
            const q = stops.get(pauseAt.page)!;
            record.stopped(first);
            // Missed here, it is asked again at the end, when the whole story is known.
            if (first) early.current = [...early.current, { part: "understand", id: q.id, wrong: 0, hints: 0, reread: false }];
            setPauseAt(null);
            pauseAt.go();
          }}
          onLook={() => setPauseAt(null)}
          onRead={() => {
            setPauseAt(null);
            if (pageRecorded && pageAudio === "ready") void readPage();
          }}
          onGoOn={() => {
            if (pauseAt.page) record.stopped(false);
            setPauseAt(null);
            pauseAt.go();
          }}
        />
      )}

      {helpDetail && (
        <dialog ref={helpDialog} aria-labelledby={helpTitle} aria-describedby={`${helpTitle}-text`} onClose={() => setHelpDetail(null)}
          className="m-auto max-h-[75svh] w-[min(calc(100vw-2rem),30rem)] overflow-y-auto rounded-2xl border border-line bg-surface p-5 text-ink shadow-xl backdrop:bg-black/35"
        >
          <h2 id={helpTitle} className="text-lg font-semibold">{t(`reader.help.${helpDetail}`)}</h2>
          <p id={`${helpTitle}-text`} lang={book.language} className={`mt-2 whitespace-pre-line text-base leading-relaxed [overflow-wrap:anywhere] ${km ? KHMER : SERIF}`}>{design[helpDetail]}</p>
          <button type="button" onClick={() => {
            helpDialog.current?.close();
            setHelpDetail(null);
          }}
            className="mt-4 min-h-10 rounded-full bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            {t("common.close")}
          </button>
        </dialog>
      )}

      {peek && peekAnchor ? (
        <div ref={peekRef} role="tooltip" aria-label={t("reader.wordHelperFor", { word: peek })} aria-live="polite" data-word-tooltip style={{ left: peekPosition?.left ?? 0, top: peekPosition?.top ?? 0, visibility: peekPosition ? "visible" : "hidden" }} className="koda-tooltip-in fixed z-50 flex w-[min(calc(100vw-1.5rem),24rem)] items-center gap-3 rounded-2xl border border-indigo-100 bg-white px-4 py-3 pr-12 shadow-xl dark:border-indigo-900 dark:bg-surface">
          <span aria-hidden="true" className={`absolute h-4 w-4 rotate-45 border-indigo-100 bg-white dark:border-indigo-900 dark:bg-surface ${peekPosition?.side === "top" ? "-bottom-2 left-1/2 -translate-x-1/2 border-b border-r" : peekPosition?.side === "left" ? "-right-2 top-1/2 -translate-y-1/2 border-r border-t" : peekPosition?.side === "right" ? "-left-2 top-1/2 -translate-y-1/2 border-b border-l" : "-top-2 left-1/2 -translate-x-1/2 border-l border-t"}`} />
          {peekPic && <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-xl bg-play-sky"><Picture name={peekPic} /></span>}
          <span className="min-w-0 flex-1">
            <span className="block text-[0.65rem] font-bold uppercase tracking-[0.16em] text-muted">{t("reader.wordHelper")}</span>
            <span className={`block text-xl font-bold leading-tight text-ink ${km ? KHMER : SERIF}`}>{peek}</span>
            {peekNote?.reading && <span className={`block text-sm text-ink ${km ? KHMER : ""}`}>{t("library.word.readAs", { word: peek })} <b>{peekNote.reading}</b></span>}
            {peekNote?.opposite && <span className={`block text-sm text-ink ${km ? KHMER : ""}`}>{t("library.word.opposite")} <b>{peekNote.opposite}</b></span>}
            {peekMeaning && !readingHelp && (
              <button type="button" aria-expanded={peekMeaningOpen} onClick={() => setPeekMeaningOpen(!peekMeaningOpen)}
                className="block min-h-9 rounded-sm text-sm font-semibold text-indigo-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-indigo-200"
              >
                {t(peekMeaningOpen ? "reader.hideMeaning" : "reader.showMeaning")}
              </button>
            )}
            {(readingHelp || peekMeaningOpen) && peekMeaning && <span className={`block py-1 text-sm leading-relaxed text-ink ${km ? KHMER : ""}`} lang={book.language}>{peekMeaning}</span>}
            {!peekMeaning && <span className="block text-sm text-muted">{t("reader.noExplanation")}</span>}
            {(peekPic || peekClip) && <span className="text-xs text-muted">{t(peekPic ? (peekClip ? "reader.pictureWordHint" : "reader.pictureWord") : "reader.tapSpeaker")}</span>}
          </span>
          {peekClip && (
            <button type="button" onClick={() => hear(peek)} aria-label={`Hear ${peek}`} className={round}>
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button type="button" onClick={() => { setPeek(null); setPeekAnchor(null); setPeekPosition(null); }} aria-label={t("common.close")} className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full border border-indigo-200 bg-white/70 text-ink transition-colors hover:border-indigo-400 dark:border-indigo-800 dark:bg-indigo-950/70">
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        null
      )}
    </UIReaderFrame>
  );
}

/** One sheet of the book. */
function Sheet({ index, count, sheetRef, children }: { index: number; count: number; sheetRef?: RefObject<HTMLDivElement | null>; children: ReactNode }) {
  const { t } = useT();
  return (
    <div
      ref={sheetRef}
      role="group"
      aria-roledescription="page"
      aria-label={index === 0 ? t("reader.cover") : t("reader.pageOf", { page: index, total: count - 1 })}
      data-book-page={index}
      className="flex min-h-full w-full flex-col py-4 sm:px-8 sm:py-8 spread:py-[clamp(0.25rem,3cqh,2rem)]"
    >
      {children}
    </div>
  );
}

/** The cover: the book's picture, edge to edge, with the title beneath it. */
const TitlePage = memo(function TitlePage({ book, km, fit, intro }: { book: Passage; km: boolean; fit: number; intro: boolean }) {
  const { t } = useT();
  const [lo, hi] = bookAges(book);
  const learn = book.learningTakeaway?.trim();
  return (
    <div data-fit-root className="flex flex-1 flex-col spread:flex-row spread:items-center spread:gap-6" style={{ "--fit": fit } as CSSProperties}>
      <div className={`relative min-h-56 flex-1 overflow-hidden rounded-3xl spread:min-h-0 spread:self-stretch ${intro ? "koda-book-in" : ""}`}>
        <Picture name={book.picture} label={book.title} className="p-6 sm:p-10" whole fill />
      </div>
      <div className={`px-2 pb-2 pt-7 text-center spread:w-[44%] spread:py-0 ${intro ? "koda-book-in [animation-delay:140ms]" : ""}`}>
        <h1 className={`font-bold leading-tight tracking-tight transition-[font-size] duration-200 ease-out motion-reduce:transition-none ${km ? `${KHMER} leading-snug` : SERIF}`} style={{ fontSize: "calc(clamp(1.75rem, 1.35rem + 1.8vw, 2.25rem) * var(--fit))" }}>{book.title}</h1>
        <p className="mt-3 text-xs uppercase tracking-[0.18em] text-neutral-500 dark:text-neutral-400">
          Level {book.band} · Ages {lo}–{hi} · {minutesToRead(book)} min
        </p>
        {learn && (
          <div className="mx-auto mt-5 max-w-[30rem] border-t border-neutral-200 pt-4 short:mt-2 short:pt-2 dark:border-neutral-700">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500 dark:text-neutral-400">{t("library.coverLearn")}</p>
            <p className={`mt-2 text-base leading-relaxed text-neutral-800 dark:text-neutral-200 ${km ? `${KHMER} leading-loose` : SERIF}`}>{learn}</p>
          </div>
        )}
      </div>
    </div>
  );
});

/**
 * How a page is arranged. The author says whether the picture comes before the
 * words or after them; the shape of the page on this screen says how. A page
 * wider than it is tall (a computer, a tablet or phone held sideways) is set like
 * an open book, picture beside words (`spread:`, see index.css); a tall one has
 * the picture above the words or below them. So one book suits every screen and
 * nobody lays it out twice.
 */
// The frame is the picture's shape, reserved before the picture arrives (see
// pictureShape.ts). On a phone everything is a banner; a side picture becomes a
// portrait only where there is room beside the words.
/**
 * The frame a picture sits in, shaped by the picture itself.
 *
 * It used to be the other way round: the frame's shape came from where the
 * picture sat and how wide the screen was — a banner above or below the words, a
 * portrait beside them — and the picture was then cropped to fill whatever it
 * landed in. That is fine while the two agree and silently destroys a page when
 * they do not. A picture placed *beside* the words on a computer stacks *above*
 * them on a phone, where the frame becomes a banner; a 3:4 portrait cropped into
 * a 2:1 banner keeps the middle third of its height and throws away the rest,
 * which is how a classroom of children became a strip of their shoulders.
 *
 * So the picture's own width ÷ height decides the frame, everywhere, and nothing
 * is ever cropped: `--shape` is the reserved shape until the picture has loaded
 * and its real one after. The page still decides how *big* it may be — the
 * height caps are expressed as a width (cap × the shape) so a tall picture on a
 * short screen gets narrower rather than squashed out of shape — and `contain`
 * is the floor under all of it, so even a frame forced off-shape shows the whole
 * picture rather than part of one.
 */
/*
 * Picture and words share one column, so their edges line up the way a printed
 * page's do. The picture's width is worked out rather than left to the frame —
 * the page's width, a comfortable reading measure, or the height cap turned into
 * a width through the picture's shape, whichever is least — and the words take
 * that same width, never narrower than a readable line. A centred picture over
 * ragged text of a different width is what made a page look unfinished.
 */
const PICTURE_W = "min(100cqw, 44rem, calc(var(--cap) * var(--fit) * var(--fit) * var(--shape)))";
const FRAME = "mx-auto shrink-0 aspect-[var(--shape)] w-[var(--picture-w)]";
const COLUMN = "mx-auto w-[min(100cqw,max(34rem,var(--picture-w)))]";
const SIDE_FRAME = "spread:mx-0 spread:w-[min(52cqw,calc(var(--cap)*var(--fit)*var(--fit)*var(--shape)))]";
const SIDE_WORDS = "spread:mx-0 spread:my-auto spread:w-auto spread:min-w-0 spread:flex-1 spread:max-w-[40rem]";
const BEFORE = { page: "flex-col spread:flex-row spread:items-center spread:justify-center spread:my-auto", frame: `${FRAME} ${SIDE_FRAME}`, words: `${COLUMN} ${SIDE_WORDS}` };
const AFTER = { ...BEFORE, page: "flex-col-reverse spread:flex-row-reverse spread:items-center spread:justify-center spread:my-auto" };
const PLACE: Record<PicturePlace, { page: string; frame: string; words: string }> = {
  top: BEFORE,
  left: BEFORE,
  bottom: AFTER,
  right: AFTER,
};

/**
 * What a picture's shape is taken to be before the picture itself can say.
 *
 * The shape a page reserves (see pictureShape.ts), which is what every picture
 * made in the studio is cropped to — so for those this is already right and the
 * page never moves. An older picture that is some other shape corrects it the
 * moment it loads.
 */
const reservedShape = (at: PicturePlace): number =>
  at === "left" || at === "right" ? PORTRAIT.width / PORTRAIT.height : BANNER.width / BANNER.height;

/**
 * A picture's shape, remembered for as long as the app is open.
 *
 * A page turned back to should not move about while its picture loads a second
 * time, and every page of a book asks about the same handful of pictures.
 */
const shapes = new Map<string, number>();

const warmed = new Map<string, HTMLImageElement>();
/** Get a photo ready to be drawn at once. A few are kept so the browser does not forget them. */
async function warmPicture(key: string): Promise<void> {
  if (!isPhoto(key) || warmed.has(key)) return;
  const url = await photoUrl(key);
  if (!url || warmed.has(key)) return;
  const image = new Image();
  warmed.set(key, image);
  if (warmed.size > 6) warmed.delete(warmed.keys().next().value!);
  image.src = url;
  try {
    await image.decode();
    if (image.naturalHeight > 0) shapes.set(key, image.naturalWidth / image.naturalHeight);
  } catch {
    warmed.delete(key); // drawn the ordinary way when its page comes
  }
}

const DEFAULT_TEXT: PageText = { size: "normal", align: "left" };
const ALIGN: Record<PageText["align"], string> = { left: "", center: "text-center", right: "text-right" };
/**
 * A page's size on a phone: most of the way there, not all of it. On a narrow
 * screen a short line set at twice the size already fills the width, and the
 * page still shrinks to fit if it needs to.
 */
const phoneSize = (size: number) => 1 + (size - 1) * 0.6;

const StoryPage = memo(function StoryPage({ book, sentences, picture, at = "top", text = DEFAULT_TEXT, stepStart, scale, fit, words, playing, playingWord, peek, onWord, end, readingHelp = false, evidence }: {
  book: Passage;
  sentences: SetSentence[];
  /** The reader's text size, as a multiple of the page's own size; the page's fit is applied on top. */
  scale: number;
  /** How far the page's picture is scaled to fit this screen, once the words are set. */
  fit: number;
  /** The book's one size for its words, from its fullest page. */
  words: number;
  /** The page's illustration, drawn with the words as in a picture book. */
  picture: string | null;
  /** Where the illustration sits. */
  at?: PicturePlace;
  /** The author's size and alignment for this page's words. */
  text?: PageText;
  stepStart: number;
  playing: string | null;
  playingWord: { sentence: string; index: number } | null;
  peek: string | null;
  onWord(w: string, target: HTMLElement): void;
  end: boolean;
  readingHelp?: boolean;
  evidence?: string | null;
}) {
  const { t } = useT();
  const km = book.language === "km";
  const wordsEl = useRef<HTMLDivElement>(null);
  const introEl = useRef<HTMLDivElement>(null);
  const design = pageDesign(sentences);
  const steps = design.layout === "steps";
  const intro = steps && design.intro && sentences.length > 1 ? sentences[0] : null;
  const tone = design.tone === "sky" ? "bg-sky-50 dark:bg-sky-950/40" : design.tone === "sun" ? "bg-violet-50 dark:bg-violet-950/40" : "";
  /*
   * The picture's own shape: what it was drawn to until it says otherwise.
   *
   * Worked out while rendering and kept against the picture it belongs to, not
   * held in state and corrected afterwards. A page turn changes the picture and
   * the shape in the same breath, and a shape that arrived a render late showed
   * the new picture in the old one's frame for a moment — a visible jump on
   * every turn between a tall picture and a wide one.
   */
  const [learned, setLearned] = useState<{ of: string; ratio: number } | null>(null);
  const shape = (learned?.of === picture ? learned.ratio : null)
    ?? (picture ? shapes.get(picture) ?? drawingRatio(picture) : undefined)
    ?? reservedShape(at);
  const learnShape = useCallback((ratio: number) => {
    if (!picture) return;
    shapes.set(picture, ratio);
    setLearned({ of: picture, ratio });
  }, [picture]);
  // Sentences run on as one paragraph, as in a book; a heading starts a new one.
  const blocks: Array<{ heading: string | null; sentences: SetSentence[] }> = [];
  for (const s of intro ? sentences.slice(1) : sentences) {
    if (steps || s.heading || !blocks.length) blocks.push({ heading: s.heading, sentences: [s] });
    else blocks[blocks.length - 1].sentences.push(s);
  }
  // Sized for a phone first and growing with the screen, then by the reader's
  // own choice of size. Younger readers get the larger type.
  const base = book.band === "A" ? "clamp(1.3rem, 1.05rem + 1.1vw, 1.65rem)" : "clamp(1.15rem, 0.95rem + 0.9vw, 1.45rem)";
  const type = km ? `${KHMER} leading-[2.1]` : `${SERIF} leading-[1.7]`;
  // A page an author made larger is already larger: the book's growth is not added on top.
  const grown = Math.max(1, words);
  const own = PAGE_TEXT_SIZES[text.size] ?? 1;
  const size = own > 1 ? Math.max(1, own / grown) : own;
  const align = ALIGN[text.align] ?? "";

  const renderBlock = (b: (typeof blocks)[number]) => (
    <>
      {b.heading && (
        <h2 className={`mb-3 text-xs font-bold uppercase tracking-[0.2em] text-neutral-500 dark:text-neutral-400 ${align} ${km ? KHMER : ""}`}>
          {b.sentences[0].sentence.words.slice(0, b.sentences[0].sentence.words.length - b.sentences[0].tokens.length).map((word, wordIndex, heading) => (
            <span
              key={wordIndex}
              data-speaking={playingWord?.sentence === b.sentences[0].sentence.id && playingWord.index === wordIndex || undefined}
              className={`rounded-sm transition-colors ${playingWord?.sentence === b.sentences[0].sentence.id && playingWord.index === wordIndex ? "text-neutral-950 dark:text-white" : ""}`}
            >
              {wordIndex === heading.length - 1 ? word.replace(/:$/, "") : word}{wordIndex === heading.length - 1 ? "" : " "}
            </span>
          ))}
        </h2>
      )}
      <p className={`m-0 ${type} ${align} text-pretty [overflow-wrap:anywhere] transition-[font-size] duration-200 ease-out motion-reduce:transition-none [--page-size:var(--page-size-phone)] sm:[--page-size:var(--page-size-wide)]`} data-text-scale={scale} data-page-size={text.size} data-page-align={text.align} style={{ fontSize: `calc(${base} * ${scale} * var(--wfit) * var(--page-size))` }}>
        {b.sentences.map((s, j) => (
          <span key={s.sentence.id}>
            <span
              data-sentence={s.sentence.id}
              data-playing={playing === s.sentence.id || undefined}
              data-reread-evidence={s.sentence.id === evidence || undefined}
              className={`rounded-sm box-decoration-clone transition-colors duration-300 motion-reduce:transition-none ${s.sentence.id === evidence ? "bg-indigo-100 text-indigo-950 dark:bg-indigo-900 dark:text-indigo-100" : playing && playing !== s.sentence.id ? "text-neutral-400 dark:text-neutral-500" : ""}`}
            >
              {s.sentence.id === evidence && (
                <span className="mr-1.5 inline-block rounded-full bg-indigo-600 px-2 py-0.5 align-middle font-sans text-xs font-semibold leading-normal text-white">{t("library.lookHere")}</span>
              )}
              {s.tokens.map((t, k) => (
                <span key={k}>
                  <Word
                    token={t}
                    active={peek === t.word}
                    hasMeaning={readingHelp && Boolean(noteFor(book, t.word)?.meaning?.trim())}
                    speaking={playingWord?.sentence === s.sentence.id && playingWord.index === s.sentence.words.length - s.tokens.length + k}
                    onWord={onWord}
                  />
                  {/* An opening quote stays with the word it opens, never alone at the end of a line. */}
                  {k === s.tokens.length - 1 || (km && /[«“(]$/.test(t.text)) ? "" : t.spaced ? " " : km ? KHMER_WORD_BREAK : " "}
                </span>
              ))}
            </span>
            {j === b.sentences.length - 1 ? "" : km && !/[។៕?!.»”"]$/u.test(s.sentence.text.trimEnd()) ? <br /> : " "}
          </span>
        ))}
      </p>
    </>
  );
  return (
    <div data-fit-root data-page-layout={steps ? "steps" : undefined} className={`@container flex flex-1 flex-col [--cap:var(--picture-max)] spread:[--cap:calc(100cqh-4rem)] ${tone ? `rounded-2xl p-3 sm:p-5 short:px-4 short:py-2 ${tone}` : ""}`} style={{ "--fit": fit, "--wfit": words, "--picture-max": PICTURE_MAX, "--shape": shape, "--picture-w": PICTURE_W, "--page-size-phone": own > 1 ? Math.max(1, phoneSize(own) / grown) : phoneSize(own), "--page-size-wide": size } as CSSProperties}>
      {design.heading?.trim() && (
        <h2 className={`mb-3 text-2xl font-semibold text-ink [overflow-wrap:anywhere] sm:text-3xl short:mb-1 short:text-xl ${type} ${align}`}>{design.heading}</h2>
      )}
      {intro && <div ref={introEl} className="relative isolate mb-4 px-1">
        <ReadMarker box={introEl} word={playingWord} scale={scale * words * size} />
        {renderBlock({ heading: intro.heading, sentences: [intro] })}
      </div>}
      <div data-picture-at={picture ? at : undefined} className={`flex ${steps ? "gap-4" : "gap-6 sm:gap-8"} ${picture ? PLACE[at].page : "my-auto flex-col"}`}>
        {picture && (
          <div className={`overflow-hidden rounded-lg transition-[width] duration-200 ease-out motion-reduce:transition-none ${PLACE[at].frame}`}>
            <Picture name={picture} className="h-full w-full" whole onRatio={learnShape} />
          </div>
        )}
        <div ref={wordsEl} className={`relative isolate grid px-1 ${steps ? "gap-3" : "gap-6"} ${picture ? PLACE[at].words : "mx-auto w-full max-w-[34em]"}`}>
          <ReadMarker box={wordsEl} word={playingWord} scale={scale * words * size} />
          {steps ? (
            <ol start={stepStart} role="list" className="m-0 grid list-none gap-3 p-0">
              {blocks.map((block, i) => (
                <li key={block.sentences[0].sentence.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
                  <span className={`mt-1 grid min-h-8 min-w-8 place-items-center rounded-full bg-indigo-100 px-1.5 text-sm font-semibold text-indigo-900 dark:bg-indigo-900 dark:text-indigo-100 ${km ? KHMER : ""}`}>
                    {km ? String(stepStart + i).replace(/[0-9]/g, digit => "០១២៣៤៥៦៧៨៩"[Number(digit)]) : stepStart + i}
                  </span>
                  <div>{renderBlock(block)}</div>
                </li>
              ))}
            </ol>
          ) : blocks.map((block) => <div key={block.sentences[0].sentence.id}>{renderBlock(block)}</div>)}
        </div>
      </div>
      {end && (
        <p className={`mt-auto pt-4 text-center text-base italic short:pt-1 text-neutral-500 dark:text-neutral-400 ${km ? KHMER : SERIF}`}>
          <span className="mx-auto mb-2 block h-px w-12 short:hidden bg-neutral-300 dark:bg-neutral-700" aria-hidden="true" />
          {km ? "ចប់" : "The end"}
        </p>
      )}
    </div>
  );
});

/**
 * The highlight under the word being read aloud.
 *
 * There is only one on a page and it travels: from word to word it glides
 * rather than blinking off one and on at the next, so a child's eye has
 * something to follow along the line. It is measured from the spoken word
 * itself and moved with a plain transition — nothing is remembered between
 * one reading and the next, so a new reading starts on its first word rather
 * than sliding in from wherever the last one stopped.
 */
function ReadMarker({ box, word, scale }: { box: RefObject<HTMLElement | null>; word: { sentence: string; index: number } | null; scale: number }) {
  const [at, setAt] = useState<{ x: number; y: number; w: number; h: number; glide: boolean } | null>(null);
  useLayoutEffect(() => {
    const el = box.current?.querySelector<HTMLElement>("[data-speaking]");
    const host = box.current;
    if (!word || !el || !host) {
      setAt(null);
      return;
    }
    // Offsets, not screen rectangles: the page may be mid-turn and transformed.
    let x = 0, y = 0;
    for (let n: HTMLElement | null = el; n && n !== host; n = n.offsetParent as HTMLElement | null) {
      x += n.offsetLeft;
      y += n.offsetTop;
    }
    const pad = el.offsetHeight * 0.12;
    setAt((prev) => ({ x: x - pad, y, w: el.offsetWidth + pad * 2, h: el.offsetHeight, glide: prev !== null }));
  }, [box, word, scale]);
  if (!at) return null;
  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute left-0 top-0 -z-10 rounded-md bg-violet-200 dark:bg-violet-500/70 ${at.glide ? "transition-[transform,width,height] duration-200 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none" : ""}`}
      style={{ transform: `translate(${at.x}px, ${at.y}px)`, width: at.w, height: at.h }}
    />
  );
}

/**
 * A word on the page. Every word answers a tap, but only the bold ones — the
 * words the quiz asks about — are buttons a keyboard stops on; a Tab through
 * every word of a story would be a chore, not help.
 */
function Word({ token, active, speaking, hasMeaning, onWord }: { token: SetToken; active: boolean; speaking: boolean; hasMeaning: boolean; onWord(w: string, target: HTMLElement): void }) {
  const mark = active ? "underline decoration-2 underline-offset-[0.2em]" : hasMeaning ? "underline decoration-dotted underline-offset-[0.2em]" : "";
  const spoken = speaking ? "text-neutral-950 dark:text-white" : "";
  if (token.emphasis === "key" || hasMeaning) {
    return (
      <button type="button" onClick={(event) => onWord(token.word, event.currentTarget)} aria-label={token.word} data-speaking={speaking || undefined} className={`cursor-pointer rounded-sm transition-[color,transform] duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 motion-reduce:transition-none ${token.emphasis === "key" ? "font-bold" : token.emphasis === "name" ? "italic" : ""} ${mark} ${spoken}`}>
        {token.text}
      </button>
    );
  }
  return (
    <span
      onClick={(event) => onWord(token.word, event.currentTarget)}
      data-word={token.word}
      data-speaking={speaking || undefined}
      className={`cursor-pointer rounded-sm transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-900 ${token.emphasis === "name" ? "italic" : ""} ${mark} ${spoken}`}
    >
      {token.text}
    </span>
  );
}
