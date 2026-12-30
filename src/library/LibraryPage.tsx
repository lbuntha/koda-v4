import type React from "react";
import { ActivityDone } from "../lib/streak";
import { memo, createContext, useCallback, useContext, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { LANG_KEY, readLang } from "./lang";
import { readPickFrom, useTodayContext } from "../components/learn/useToday";
import { ArrowLeft, BookOpen, Check, ChevronDown, Globe, RotateCcw, Search, Star, Volume2, X } from "lucide-react";
import { LetterWheel } from "../components/wheel/LetterWheel";
import { LetterSlots } from "../components/wheel/LetterSlots";
import { ScoringAPI } from "../lib/scoring";
import { bookAges, noteFor, type Language, type Passage } from "./data/passage";
import { ringOf } from "./data/spellingDeck";
import { BookStore, useShelf } from "./bookStore";
import { spellsWord, tilesOf } from "./data/tiles";
import { unitLabel } from "./data/khmer";
import { levelName, drawnLeftNote, nextUnit, orderFeedback, spellingLevel, unitCue, type SpellingLevel } from "./data/khmerCoach";
import { motion, useReducedMotion } from "motion/react";
import { prefetchUnits, sayUnit, useSoundNames } from "../soundNames/store";
import { BookRecorder } from "./learning";
import { AskAtHome } from "./AskAtHome";
import { FavouritePicture } from "./FavouritePicture";
import { keepsakeOf } from "./keepsake";
import { Picture } from "./Picture";
import { isPhoto } from "./photos";
import { LibraryProgress, type BookProgress } from "./progress";
import { OPTIONAL_PARTS, PARTS, notesQuiz, isFirstTry, minutesToRead, parentSummary, quizOf, rereadSentence, starsForBook, tally, wordsToPractise, type Outcome, type QuizItem } from "./session";
import { playBookRecording, stop } from "./voice";
import { prefetchBook } from "./clips";
import { prefetchPhotos } from "./photos";
import { reportBook, type ReportReason } from "./api";
import { BookReader, type ReaderPage } from "./BookReader";
import { playSound } from "../utils/audio";
import { UIAnswerFlash, UIArtIcon, UIButton, UICard, UICarousel, UIMenu, UIMenuItem, UIGuideBubble, UIBookCard, UILinkButton, UIQuizToolbar, UIMatchPairs, UISearchInput } from "../components/ui";
import { themeSystem } from "../lib/themeSystem";
import type { SvgAssetId } from "../assets/svg";
import "./khmerFont";
import { useT } from "../lib/i18n";

/**
 * Koda Library — a shelf of short stories to read, answer and spell.
 *
 * A module of its own, not a skill: books are content, not curriculum, so there
 * are no lessons, no locks and no course position here. Phase 2 plays the bundled
 * starter shelf; published books arrive with the server in Phase 3.
 *
 * Screens: catalog → book → read → quiz (understand, words, spell) → results.
 */

type Screen = "catalog" | "book" | "read" | "quiz" | "results";

/** Each book language in its own name, so a reader finds theirs whatever the app is set to. */
const LANGUAGE_NAMES: Record<Language, string> = { en: "English", km: "ភាសាខ្មែរ" };
const KHMER = "font-['Noto_Sans_Khmer','Khmer_OS','Khmer_MN',sans-serif]";
const COVER: Record<string, string> = {
  Animals: "from-indigo-500 to-indigo-800",
  Food: "from-emerald-500 to-emerald-800",
  Family: "from-rose-500 to-rose-800",
  Places: "from-purple-500 to-purple-800",
  "Weather & play": "from-sky-500 to-indigo-700",
  Everyday: "from-indigo-400 to-purple-700",
};
/** Catalog layout knobs, named once so the page has no loose numbers. */
const TILE_MIN = "16rem";
/** A book card's width in a sideways row, and the grid a row opens into. */
const ROW_ITEM = "[&>li]:w-full sm:[&>li]:w-72";
const ROW_GRID = "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
const kh = (p: { language: Language }) => (p.language === "km" ? KHMER : "");



/** A book with no questions, read to the end: that is the activity, so it counts towards today's goal. */
export function finishUnasked(book: Passage): void {
  LibraryProgress.set(book.id, { stage: "done", rev: book.rev, firstTry: 0, total: 0 });
  ActivityDone.announce();
  playSound("pop");
}

/** A book finished with its questions: kept as done, with its stars. The same wherever it was read. */
export function finishBook(book: Passage, outcomes: readonly Outcome[]): number {
  const quiz = quizOf(book);
  const stars = starsForBook(outcomes, quiz.length, ScoringAPI.current());
  const firstTry = tally(outcomes, quiz).reduce((n, part) => n + part.firstTry, 0);
  LibraryProgress.set(book.id, { stage: "done", rev: book.rev, firstTry, total: quiz.length, stars });
  ActivityDone.announce();
  return stars;
}

export interface LibraryPageProps {
  /** Lets the app shell give the reader the phone screen on mobile. */
  onReaderChange?(open: boolean): void;
  /** Whether a book is open at all (its page, the reader, the quiz, the results) — the phone hides its tab bar then. */
  onBookChange?(open: boolean): void;
  /** Shown inside Learn, which carries the page's title. */
  embedded?: boolean;
  /** Open this book's page straight away — a Today pick on Home. */
  openBookId?: string | null;
  /** The book above was opened (or is not on the shelf), so the host can forget it. */
  onOpened?(): void;
}

export function LibraryPage({ onReaderChange, onBookChange, embedded = false, openBookId, onOpened }: LibraryPageProps) {
  const [screen, setScreen] = useState<Screen>("catalog");
  const [bookId, setBookId] = useState<string | null>(null);
  const [lang, setLangState] = useState<Language>(readLang);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [earned, setEarned] = useState(0);
  /** Questions answered between the pages of the story. */
  const [early, setEarly] = useState<Outcome[]>([]);
  const shelf = useShelf();
  const book = shelf.find((p) => p.id === bookId) ?? null;
  // What "Next story" opens: the next book in this language not yet finished.
  const nextStory = book && screen === "results"
    ? shelf.find((p) => p.language === book.language && p.id !== book.id && LibraryProgress.get(p.id, p.rev)?.stage !== "done") ?? null
    : null;
  const top = useRef<HTMLDivElement>(null);

  const setLang = (l: Language) => {
    setLangState(l);
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {
      /* a remembered language is a convenience */
    }
  };
  const go = (s: Screen) => {
    stop();
    setScreen(s);
    top.current?.scrollIntoView?.({ block: "start" });
  };
  useEffect(() => () => stop(), []);
  useEffect(() => {
    onReaderChange?.(screen === "read" || screen === "quiz");
  }, [onReaderChange, screen]);
  useEffect(() => {
    onBookChange?.(screen !== "catalog");
  }, [onBookChange, screen]);

  const open = useCallback((id: string) => {
    setEarly([]);
    setBookId(id);
    go("book");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- go only touches refs and setters

  // A Today pick from Home: open its page once, then let the host forget it.
  // If the book is not on the shelf yet, wait while the shelf is still being
  // read or downloaded rather than dropping the child on the catalog.
  const openedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!openBookId) {
      openedFor.current = null;
      return;
    }
    if (openedFor.current === openBookId) return;
    const found = shelf.some((b) => b.id === openBookId);
    if (!found && !BookStore.ready()) return;
    openedFor.current = openBookId;
    if (found) open(openBookId);
    onOpened?.();
  }, [openBookId, shelf]); // eslint-disable-line react-hooks/exhaustive-deps -- open and onOpened are stable enough; the guard makes this once per target

  // scroll-mt: a phone's toolbar is sticky, and scrolling to the top must land
  // below it, or a book opens with its back link hidden under the bar.
  return (
    <div ref={top} className={`mx-auto w-full max-w-5xl ${screen === "read" || screen === "quiz" ? "px-0 pb-4" : "scroll-mt-14 px-2 pb-24 rail:scroll-mt-0"} pt-4 sm:px-6`} data-koda-library>
      {screen === "catalog" && <Catalog shelf={shelf} lang={lang} onLang={setLang} onOpen={open} embedded={embedded} />}
      {book && screen === "book" && (
        <BookPage book={book} onBack={() => go("catalog")} onRead={() => go("read")} />
      )}
      {book && screen === "read" && (
        <Reader
          book={book}
          onBack={() => go("book")}
          onReady={(answered) => {
            setEarly(answered);
            // No questions in this book: an empty quiz would be a blank screen
            // with nothing to press, so reading it to the end finishes it.
            if (quizOf(book).length === 0) {
              finishUnasked(book);
              go("book");
              return;
            }
            LibraryProgress.set(book.id, { stage: "quiz", rev: book.rev });
            setOutcomes([]);
            go("quiz");
          }}
        />
      )}
      {book && screen === "quiz" && (
        <Quiz
          book={book}
          early={early}
          onLeave={() => go("book")}
          onFinish={(result) => {
            setOutcomes(result);
            setEarly([]);
            setEarned(finishBook(book, result));
            go("results");
          }}
        />
      )}
      {book && screen === "results" && (
        <Results book={book} outcomes={outcomes} stars={earned} next={nextStory} onNext={open} onShelf={() => go("catalog")} onAgain={() => go("read")} />
      )}
    </div>
  );
}

/**
 * An author's test run of a book that may not be published yet.
 *
 * The same reader, quiz and results a child gets, with nothing kept: no progress,
 * and the learning log told "preview", which keeps it out of every child's
 * record.
 */
export function BookPreview({ book, onExit, pageControls }: { book: Passage; onExit(): void; pageControls?: (page: ReaderPage | null) => ReactNode }) {
  const { t: tr } = useT();
  const [screen, setScreen] = useState<"read" | "quiz" | "results">("read");
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  useEffect(() => () => stop(), []);
  return (
    <div data-koda-library data-preview>
      <p className="mb-3 rounded-2xl border border-dashed border-indigo-400 bg-indigo-50 px-3 py-2 text-sm font-bold text-indigo-900 dark:bg-indigo-950 dark:text-indigo-100">
        {tr("library.previewNote")}
      </p>
      {screen === "read" && <Reader book={book} preview pageControls={pageControls} onBack={onExit} onReady={() => (quizOf(book).length ? setScreen("quiz") : onExit())} />}
      {screen === "quiz" && <Quiz book={book} preview onLeave={onExit} onFinish={(o) => { setOutcomes(o); setScreen("results"); }} />}
      {screen === "results" && <Results book={book} outcomes={outcomes} onShelf={onExit} onAgain={() => setScreen("read")} />}
      {screen === "read" && book.sourceCredit && <BookCredits book={book} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Catalog                                                                     */
/* -------------------------------------------------------------------------- */

function useProgress(): (p: Passage) => BookProgress | null {
  const version = useSyncExternalStore(LibraryProgress.subscribe, LibraryProgress.version, LibraryProgress.version);
  // Stable until progress changes, so memoised tiles are not re-rendered by unrelated state.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useCallback((p: Passage) => LibraryProgress.get(p.id, p.rev), [version]);
}

const wordCounts = new WeakMap<Passage, number>();
/** A book's word count, worked out once per book rather than on every render. */
const wordsIn = (book: Passage): number => {
  let n = wordCounts.get(book);
  if (n === undefined) {
    n = book.sentences.reduce((total, sentence) => total + sentence.words.length, 0);
    wordCounts.set(book, n);
  }
  return n;
};
const categoryOf = (p: Passage) => p.category ?? "Everyday";

function Cover({ book, size = "shelf", showTitle = size === "page", read = false }: { book: Passage; size?: "shelf" | "page"; showTitle?: boolean; read?: boolean }) {
  const { t: tr } = useT();
  const shelf = size === "shelf";
  const [from, to] = bookAges(book);
  return (
    <span
      className={`relative grid ${size === "page" ? "aspect-[4/3] sm:aspect-[3/4]" : "aspect-[5/2] sm:aspect-[2/1]"} ${shelf ? "bg-gradient-to-br from-slate-50 to-indigo-100 p-3 sm:p-4" : "content-end overflow-hidden rounded-2xl bg-gradient-to-br p-3 shadow-md"} ${COVER[book.category ?? ""] ?? "from-indigo-500 to-indigo-800"} ${size === "page" ? "w-full max-w-none sm:max-w-[220px]" : "w-full"}`}
    >
      <span className={`absolute left-3 top-3 z-10 rounded-full px-3 py-1 text-[11px] font-black ${shelf ? "bg-emerald-700 text-white" : "bg-white/95 text-slate-900"}`}>{tr("library.level", { level: book.band })} · {tr("library.ages", { from, to })}</span>
      {shelf && <span className="absolute right-3 top-3 z-10 rounded-full bg-indigo-100 px-3 py-1 text-[11px] font-black text-slate-700">{book.category ?? "Story"}</span>}
      {shelf && read && (
        <span className="absolute bottom-3 left-3 z-10 inline-flex items-center gap-1 rounded-full bg-slate-800/85 px-3 py-1 text-[11px] font-black text-white">
          <Check className="h-3.5 w-3.5" aria-hidden="true" />{tr("library.readBadge")}
        </span>
      )}
      <span className={`absolute ${shelf ? "inset-0" : "inset-x-[14%] top-[13%] aspect-square rounded-full bg-white/90 p-[10%]"}`}>
        <Picture name={book.picture} />
      </span>
      {!shelf && showTitle && <span className={`relative text-[15px] font-extrabold leading-tight text-white drop-shadow ${kh(book)}`}>{book.title}</span>}
    </span>
  );
}

function Catalog({ shelf, lang, onLang, onOpen, embedded }: { shelf: readonly Passage[]; lang: Language; onLang(l: Language): void; onOpen(id: string): void; embedded: boolean }) {
  const { t: tr } = useT();
  const progressOf = useProgress();
  const todayContext = useTodayContext();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const deferredQ = useDeferredValue(q);
  const query = deferredQ.trim().toLowerCase();
  const mine = useMemo(() => shelf.filter((p) => p.language === lang), [shelf, lang]);
  const cats = useMemo(() => [...new Set(mine.map(categoryOf))], [mine]);
  const active = cat === "All" || cats.includes(cat) ? cat : "All";
  /* A book already read stays on the shelf, but after the ones still to read. */
  const list = useMemo(() => {
    const done = (p: Passage) => (progressOf(p)?.stage === "done" ? 1 : 0);
    return mine
      .filter((p) => (active === "All" || categoryOf(p) === active) && (!query || p.title.toLowerCase().includes(query)))
      .sort((a, b) => done(a) - done(b));
  }, [mine, active, query, progressOf]);
  const reading = list
    .filter((p) => {
      const st = progressOf(p)?.stage;
      return st === "read" || st === "quiz";
    })
    .sort((a, b) => (progressOf(b)?.updatedAt ?? 0) - (progressOf(a)?.updatedAt ?? 0));
  // A book already under "Continue reading" is not listed a second time below it.
  const readingIds = new Set(reading.map((p) => p.id));
  /* The banner is Today's Read pick — the same one Home offers: the book being
     read most recently, else a new one that suits the child and goes with what
     they did lately. The first unopened book is the fallback. */
  const hero = readPickFrom(shelf, lang, todayContext)?.book ?? reading[0] ?? mine.find((p) => !progressOf(p)) ?? null;
  const browsing = !query && active === "All";
  const belowReading = reading.filter((p) => p.id !== hero?.id);
  const belowShelves = cats
    .map((c) => [c, list.filter((p) => categoryOf(p) === c && !readingIds.has(p.id))] as const)
    .filter(([, books]) => books.length > 0);
  /** Finished stories, newest first, each as the picture the child liked best. */
  const kept = mine
    .flatMap((book) => {
      const progress = progressOf(book);
      const picture = keepsakeOf(book, progress);
      return progress && picture ? [{ book, picture, at: progress.updatedAt }] : [];
    })
    .sort((a, b) => b.at - a.at);
  const other: Language = lang === "en" ? "km" : "en";
  const otherCount = useMemo(() => shelf.filter((p) => p.language === other).length, [shelf, other]);

  /** A searched or filtered list: everything at once, as a grid. */
  const gridRow = (title: string, books: readonly Passage[], note?: string) =>
    books.length ? (
      <section key={title} className="mt-6 sm:mt-8">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-extrabold text-ink">{title}</h2>
          {note && <span className="text-xs text-muted">{note}</span>}
        </div>
        <ul className="grid grid-cols-1 gap-3 sm:gap-4 sm:[grid-template-columns:repeat(auto-fill,minmax(var(--tile-min),1fr))]" style={{ "--tile-min": TILE_MIN } as React.CSSProperties}>
          {books.map((b) => (
            <li key={b.id}>
              <BookTile book={b} progress={progressOf(b)} onOpen={onOpen} />
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  /** Browsing: one row a shelf, scrolling sideways, opened out on "See all". */
  const shelfRow = (title: string, books: readonly Passage[]) =>
    books.length ? (
      <UICarousel key={title} title={title} count={books.length} itemClass={ROW_ITEM} gridClass={ROW_GRID} seeAllAfter={3}
        className="mt-6 sm:mt-8 [content-visibility:auto] [contain-intrinsic-size:auto_22rem]">
        {books.map((b) => (
          <li key={b.id}>
            <BookTile book={b} progress={progressOf(b)} onOpen={onOpen} />
          </li>
        ))}
      </UICarousel>
    ) : null;

  /* Beside the search rather than alone in the header, where on a phone it
     left a band of empty space above the banner. */
  const languageMenu = (
    <UIMenu align="end" className="w-44" trigger={({ toggle, isOpen }) => (
      <UIButton type="button" size="sm" variant="secondary" className="rounded-full" icon={<Globe className="h-4 w-4" />} iconRight={<ChevronDown className="h-4 w-4" />}
        aria-haspopup="menu" aria-expanded={isOpen} aria-label={`${tr("library.bookLanguageLabel")}: ${LANGUAGE_NAMES[lang]}`} onClick={toggle}>
        <span className={lang === "km" ? KHMER : ""}>{LANGUAGE_NAMES[lang]}</span>
      </UIButton>
    )}>
      {({ close }) => (["en", "km"] as const).map((l) => (
        <UIMenuItem key={l} isActive={lang === l} onSelect={() => { onLang(l); close(); }}>
          <span className={l === "km" ? KHMER : ""}>{LANGUAGE_NAMES[l]}</span>
        </UIMenuItem>
      ))}
    </UIMenu>
  );

  return (
    /* Inside Learn the switcher above already spaces the page; the banner needs no top margin of its own. */
    <div className={embedded ? "sm:[&>section:first-child]:mt-0" : undefined}>
      {!embedded && (
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            {/* Below `rail:` the app bar already names the page; the heading stays for screen readers. */}
            <h1 className="sr-only text-3xl font-extrabold tracking-tight text-ink rail:not-sr-only">{tr("library.bookTitle")}</h1>
            <p className="hidden text-sm text-muted sm:block">{tr("library.tagline")}</p>
          </div>
        </header>
      )}

      {browsing && hero && <LibraryHero book={hero} reading={readingIds.has(hero.id)} progress={progressOf(hero)} onOpen={onOpen} />}

      <div className="mt-4 flex items-center justify-end gap-2 sm:mt-5">
        {mine.length > 0 && (
          <UISearchInput label={tr("library.search")} value={q} onChange={(e) => setQ(e.target.value)} className="flex-1" />
        )}
        <div className="shrink-0">{languageMenu}</div>
      </div>

      {cats.length > 1 && (
        <div role="group" aria-label={tr("library.category")} className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          {["All", ...cats].map((c) => (
            <UIButton key={c} type="button" size="sm" variant={active === c ? "primary" : "secondary"} aria-pressed={active === c} onClick={() => setCat(c)} className="shrink-0 rounded-full">
              {c === "All" ? tr("library.all") : c}
            </UIButton>
          ))}
        </div>
      )}

      {mine.length === 0 ? (
        <ShelfNote
          title={tr("library.shelfEmpty.title", { language: tr(`library.bookLanguage.${lang}`) })}
          note={tr("library.shelfEmpty.note")}
          other={otherCount ? { label: LANGUAGE_NAMES[other], count: otherCount, onSwitch: () => onLang(other) } : null}
        />
      ) : query ? (
        gridRow(tr("library.resultsFor", { query: deferredQ.trim() }), list, tr("library.books", { count: list.length })) ?? (
          <ShelfNote icon="search" title={tr("library.noMatchFor", { query: deferredQ.trim() })} note={tr("library.noMatchNote")} action={{ label: tr("library.clearSearch"), onClick: () => setQ("") }} />
        )
      ) : !browsing ? (
        gridRow(active, list, tr("library.books", { count: list.length }))
      ) : (
        <>
          {/* The banner already shows the book read last; the row is for the rest. */}
          {shelfRow(tr("library.continueReading"), belowReading)}
          {kept.length > 0 && (
            <UICarousel title={tr("library.myShelf")} count={kept.length} itemClass="[&>li]:w-28 sm:[&>li]:w-36" gridClass="grid-cols-3 sm:grid-cols-5 lg:grid-cols-7" seeAllAfter={3} className="mt-6 sm:mt-8">
              {kept.map(({ book, picture }) => (
                <li key={book.id}>
                  <button type="button" onClick={() => onOpen(book.id)} className="group block w-full rounded-2xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">
                    <span className="relative block aspect-square overflow-hidden rounded-2xl border-4 border-surface bg-surface-muted shadow-md transition-transform group-hover:-translate-y-0.5 motion-reduce:transition-none"><Picture name={picture} fill={isPhoto(picture)} /></span>
                    <span className={`mt-2 line-clamp-2 px-1 text-sm font-bold leading-snug text-ink ${kh(book)}`}>{book.title}</span>
                  </button>
                </li>
              ))}
            </UICarousel>
          )}
          {belowShelves.map(([c, books]) => shelfRow(c, books))}
          {/* Everything there is is already in the banner: say so, rather than leave a blank page. */}
          {belowReading.length === 0 && belowShelves.length === 0 && (
            <ShelfNote
              icon="done"
              title={tr("library.allHere.title", { language: tr(`library.bookLanguage.${lang}`) })}
              note={tr("library.allHere.note")}
              other={otherCount ? { label: LANGUAGE_NAMES[other], count: otherCount, onSwitch: () => onLang(other) } : null}
            />
          )}
        </>
      )}
    </div>
  );
}

/**
 * What the shelf says instead of going blank: no books in this language yet,
 * nothing more beyond the banner, or a search with no match — each with the one
 * thing worth doing next.
 */
function ShelfNote({ title, note, icon = "book", other = null, action }: {
  title: string; note: string; icon?: "book" | "done" | "search";
  other?: { label: string; count: number; onSwitch(): void } | null;
  action?: { label: string; onClick(): void };
}) {
  const { t: tr } = useT();
  const Icon = icon === "search" ? Search : icon === "done" ? Check : BookOpen;
  return (
    <section className="mt-6 flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-line bg-surface px-6 py-10 text-center sm:mt-8">
      <span className="grid h-16 w-16 place-items-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300" aria-hidden="true">
        <Icon className="h-8 w-8" />
      </span>
      <h2 className="text-lg font-extrabold text-ink">{title}</h2>
      <p className="max-w-sm text-sm text-muted">{note}</p>
      {other && (
        <UIButton type="button" variant="secondary" icon={<Globe className="h-4 w-4" />} onClick={other.onSwitch}>
          <span className={other.label === LANGUAGE_NAMES.km ? KHMER : ""}>{tr("library.readIn", { language: other.label, count: other.count })}</span>
        </UIButton>
      )}
      {action && <UIButton type="button" variant="secondary" onClick={action.onClick}>{action.label}</UIButton>}
    </section>
  );
}

/** The book to carry on with, or a new one to start: large, one tap to its page. */
function LibraryHero({ book, reading, progress, onOpen }: { book: Passage; reading: boolean; progress: BookProgress | null; onOpen(id: string): void }) {
  const { t: tr } = useT();
  /* The shared banner violet, as Learn's and Trace's — not the book's category colour. */
  const tone = themeSystem.heroGradient;
  return (
    <section className={`relative mt-0 grid overflow-hidden rounded-3xl sm:mt-5 text-white sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] ${tone}`} aria-label={tr(reading ? "library.hero.carryOn" : "library.hero.tryNew")}>
      <div className="relative z-10 flex flex-col justify-center gap-3 p-5 pt-0 sm:p-8">
        <span className="text-xs font-extrabold uppercase tracking-widest text-white/80">{tr(reading ? "library.hero.carryOn" : "library.hero.tryNew")}</span>
        <h2 className={`text-3xl font-extrabold leading-tight text-white sm:text-4xl ${kh(book)}`}>{book.title}</h2>
        <p className="text-sm font-semibold text-white/85">
          {tr("library.level", { level: book.band })} · {tr("library.minRead", { count: minutesToRead(book) })}
          {book.category ? ` · ${book.category}` : ""}
          {reading && progress?.stage === "quiz" ? ` · ${tr("library.inProgress")}` : ""}
        </p>
        {/* Medium and white-on-violet, as Trace's banner; the full width of a phone. */}
        <div className="mt-1">
          <UIButton variant="light" icon={<BookOpen aria-hidden="true" />} onClick={() => onOpen(book.id)} className="w-full sm:w-auto">
            {tr(reading ? "library.hero.keepReading" : "library.hero.startReading")}
          </UIButton>
        </div>
      </div>
      {/* A photo fills its side and fades into the colour, a poster rather than a
          picture in a box; on a phone it is a band across the top. A drawing
          floats large and whole — cropping one cuts off what it shows. */}
      {isPhoto(book.picture) ? (
        <span className="relative order-first block h-44 [mask-image:linear-gradient(to_bottom,black_55%,transparent)] sm:order-none sm:h-auto sm:min-h-64 sm:[mask-image:linear-gradient(to_right,transparent,black_35%)]" aria-hidden="true">
          <Picture name={book.picture} fill />
        </span>
      ) : (
        <span className="relative order-first flex h-40 items-center justify-center p-4 sm:order-none sm:h-auto sm:min-h-64 sm:p-8" aria-hidden="true">
          <span className="block h-full w-full max-w-56 drop-shadow-lg"><Picture name={book.picture} /></span>
        </span>
      )}
    </section>
  );
}

const BookTile = memo(function BookTile({ book, progress, onOpen }: { book: Passage; progress: BookProgress | null; onOpen(id: string): void }) {
  const { t: tr } = useT();
  const st = progress?.stage;
  const label = st === "done" ? `${tr("library.finished")}${progress?.total ? ` ${progress.firstTry}/${progress.total}` : ""}` : st ? tr("library.inProgress") : tr("lessonCard.tone.advance");
  const wordCount = wordsIn(book);
  return (
    <UIBookCard
      cover={<Cover book={book} read={st === "done"} />}
      title={<span className={kh(book)}>{book.title}</span>}
      meta={<>{tr("library.minRead", { count: minutesToRead(book) })}<span className="hidden sm:inline"> · {tr("library.words", { count: wordCount })}</span></>}
      status={<span className={st === "done" ? "text-emerald-700 dark:text-emerald-400" : undefined}>{label}</span>}
      quizLabel={tr("library.quizzes", { count: book.questions.length })}
      hasAudio={book.sentences.some((sentence) => Boolean(sentence.audio))}
      onClick={() => onOpen(book.id)}
      ariaLabel={`${book.title}. ${tr("library.level", { level: book.band })}. ${tr("library.ages", { from: bookAges(book)[0], to: bookAges(book)[1] })}. ${label}.`}
      className={st === "done" ? "opacity-80" : ""}
    />
  );
});

/* -------------------------------------------------------------------------- */
/* Book page                                                                   */
/* -------------------------------------------------------------------------- */

function BackBar({ label, onBack, right, mobileSafe = false }: { label: string; onBack(): void; right?: ReactNode; mobileSafe?: boolean }) {
  return (
    <div className={`${mobileSafe ? "mobile-reader-toolbar" : ""} mb-4`}>
      <div className={`${mobileSafe ? "mobile-reader-toolbar-row" : ""} flex flex-wrap items-center justify-between gap-2`}>
        <UILinkButton type="button" onClick={onBack} className="text-base">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {label}
        </UILinkButton>
        {right}
      </div>
    </div>
  );
}

function BookPage({ book, onBack, onRead }: { book: Passage; onBack(): void; onRead(): void }) {
  const { t: tr } = useT();
  const progress = useProgress()(book);
  const [clips, setClips] = useState<{ ready: number; total: number } | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let live = true;
    setSaving(true);
    // Reported as it goes, not only when it finishes: the first save of a book
    // on a slow connection takes a while, and a line that counts up is the
    // difference between "it is working" and "it is broken".
    void prefetchBook(book, (p) => live && setClips(p))
      .then((r) => { if (live) { setClips(r); setSaving(false); } });
    void prefetchPhotos(book); // so its photos show on the bus too
    return () => { live = false; };
  }, [book]);
  // The Words questions' words, then any other word the author gave a reading or opposite.
  const vocab = [...new Set([...book.questions.flatMap((q) => (q.kind === "vocab" ? [q.word] : [])), ...Object.keys(book.wordNotes ?? {}).filter((w) => noteFor(book, w))])];
  const count = (k: string) => book.questions.filter((q) => q.kind === k).length;
  // A Khmer book's spelling level: its hardest spelling word.
  const levels = book.language === "km" ? book.questions.flatMap((q) => (q.kind === "spell" ? [spellingLevel(tilesOf(q.word, "km"))] : [])) : [];
  const level = levels.length ? (Math.max(...levels) as SpellingLevel) : null;
  const wordCount = wordsIn(book);
  const progressLabel = progress?.stage === "done" ? `${tr("library.finished")}${progress.total ? ` ${progress.firstTry}/${progress.total}` : ""}` : progress ? tr("library.inProgress") : tr("lessonCard.tone.advance");
  return (
    <div>
      <BackBar label={tr("library.bookTitle")} onBack={onBack} />
      <div className="grid gap-6 sm:grid-cols-[220px_minmax(0,1fr)]">
        <UIBookCard
          cover={<Cover book={book} />}
          title={<span className={kh(book)}>{book.title}</span>}
          meta={`${tr("library.minRead", { count: minutesToRead(book) })} · ${tr("library.words", { count: wordCount })}`}
          status={<span className={progress?.stage === "done" ? "text-emerald-700 dark:text-emerald-400" : undefined}>{progressLabel}</span>}
          quizLabel={tr("library.quizzes", { count: book.questions.length })}
          hasAudio={book.sentences.some((sentence) => Boolean(sentence.audio))}
          showAction={false}
          className="h-fit self-start"
          onClick={onRead}
          ariaLabel={`${book.title}. ${progressLabel}.`}
        />
        <div>
          <h1 className="sr-only">{book.title}</h1>
          <div className="mt-4">
            <UIButton type="button" onClick={onRead} icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}>
              {progress?.stage === "done" ? tr("reader.readAgain") : progress ? tr("library.keepReading") : tr("library.read")}
            </UIButton>
          </div>
          {book.learningTakeaway?.trim() && (
            <section className="mt-5 rounded-2xl bg-indigo-50 px-4 py-3.5 dark:bg-indigo-950">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">{tr("library.coverLearn")}</h2>
              <p className={`mt-1.5 text-lg leading-relaxed text-ink ${kh(book)}`}>{book.learningTakeaway.trim()}</p>
            </section>
          )}
          <ol className="mt-5 grid gap-2">
            {[
              [tr("library.step.read"), progress !== null],
              [tr("library.step.understand", { count: count("comprehension") }), progress?.stage === "done"],
              ...(count("match") ? [[tr("library.step.match", { count: count("match") }), progress?.stage === "done"] as const] : []),
              [tr("library.step.words", { count: count("vocab") }), progress?.stage === "done"],
              ...(["opposite", "reading"] as const).flatMap((kind) => {
                const pairs = notesQuiz(book, kind).reduce((n, q) => n + q.pairs.length, 0);
                return pairs ? [[tr(`library.step.${kind}`, { count: pairs }), progress?.stage === "done"] as const] : [];
              }),
              [
                tr("library.step.spell", { count: count("spell") }) +
                  (level ? ` · ${tr("library.step.spellLevel", { level, name: levelName(level) })}` : ""),
                progress?.stage === "done",
              ],
            ].map(([text, done], i) => (
              <li key={i} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-2.5 text-ink">
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black ${done ? "bg-emerald-600 text-white" : "bg-surface-muted text-ink"}`}>{done ? <Check className="h-4 w-4" aria-hidden="true" /> : i + 1}</span>
                {text}
                {done && <span className="sr-only">({tr("skillCard.done")})</span>}
              </li>
            ))}
          </ol>
          {vocab.length > 0 && (
            <div className="mt-4">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted">{tr("library.wordsYouWillMeet")}</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {vocab.map((w) => {
                  const note = noteFor(book, w);
                  return (
                    <span key={w} className={`rounded-full bg-indigo-50 px-3 py-1 font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 ${kh(book)}`}>
                      {w}
                      {note?.reading && <span className="ml-1.5 font-semibold text-indigo-600 dark:text-indigo-300">({note.reading})</span>}
                      {note?.opposite && <span className="ml-1.5 font-semibold text-indigo-600 dark:text-indigo-300">≠ {note.opposite}</span>}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
          {clips && clips.total > 0 && (
            <p className="mt-4 text-xs font-bold text-muted" aria-live="polite">
              {saving && clips.ready < clips.total
                ? `🔊 ${tr("library.voice.saving", { ready: clips.ready, total: clips.total })}`
                : clips.ready === clips.total
                  ? `🔊 ${tr("library.voice.saved")}`
                  : `🔊 ${tr("library.voice.partial", { ready: clips.ready, total: clips.total })}`}
            </p>
          )}
          <BookCredits book={book} />
          <ReportBook book={book} />
        </div>
      </div>
    </div>
  );
}

function BookCredits({ book }: { book: Passage }) {
  const { t: tr } = useT();
  const credit = book.sourceCredit;
  return (
    <>
      {book.provenance && <p lang={book.language} className={`mt-4 text-xs text-muted ${kh(book)}`}>{book.provenance}</p>}
      {typeof credit?.text === "string" && credit.text.trim() && (
        <details className="mt-2 text-xs text-muted">
          <summary className="w-fit cursor-pointer">{tr("library.sourceCredits")}</summary>
          <p lang={book.language} className={`mt-2 leading-relaxed ${kh(book)}`}>{credit.text}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {typeof credit.url === "string" && credit.url.startsWith("https://") && <a href={credit.url} className="underline">{tr("library.originalStory")}</a>}
            {typeof credit.licenseUrl === "string" && credit.licenseUrl.startsWith("https://") && <a href={credit.licenseUrl} className="underline">{tr("library.sourceLicense")}</a>}
          </div>
        </details>
      )}
    </>
  );
}

/* Worded under `library.report.reason.<reason>`. */
const REASONS: ReportReason[] = ["wrong_in_story", "wrong_question", "not_for_children", "other"];

/**
 * "Report a problem" — for a grown-up who spots something wrong. Quiet on
 * purpose: it is a link, not a button a child is drawn to, and it goes to the
 * authors in Library Studio, not to anyone else.
 */
function ReportBook({ book }: { book: Passage }) {
  const { t: tr } = useT();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("wrong_question");
  const [note, setNote] = useState("");
  const [state, setState] = useState<"" | "sending" | "sent" | "failed">("");
  if (state === "sent") return <p role="status" className="mt-3 text-xs font-bold text-emerald-700 dark:text-emerald-400">{tr("library.report.thanks")}</p>;
  if (!open) {
    return (
      <button type="button" className="mt-3 min-h-11 text-xs font-bold text-muted underline underline-offset-4" onClick={() => setOpen(true)}>
        {tr("library.report.open")}
      </button>
    );
  }
  const send = async () => {
    setState("sending");
    try {
      await reportBook(book.id, book.rev, reason, note);
      setState("sent");
    } catch {
      setState("failed");
    }
  };
  return (
    <form className="mt-3 grid gap-2 rounded-2xl border border-line bg-surface p-3" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <fieldset>
        <legend className="mb-1 text-xs font-extrabold uppercase tracking-wider text-muted">{tr("library.report.whatIsWrong")}</legend>
        {REASONS.map((r) => (
          <label key={r} className="flex min-h-11 items-center gap-2 text-sm text-ink">
            <input type="radio" name="report-reason" className="h-5 w-5 accent-indigo-600" checked={reason === r} onChange={() => setReason(r)} />
            {tr(`library.report.reason.${r}`)}
          </label>
        ))}
      </fieldset>
      <label className="text-sm text-ink">
        <span className="mb-1 block text-xs font-extrabold uppercase tracking-wider text-muted">{tr("library.report.anythingToAdd")}</span>
        <textarea className="min-h-16 w-full rounded-xl border border-line bg-surface px-3 py-2 text-ink" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {state === "failed" && <p role="alert" className="text-sm font-bold text-rose-700 dark:text-rose-400">{tr("library.report.failed")}</p>}
      <div className="flex gap-2">
        <UIButton type="submit" size="sm" isLoading={state === "sending"}>{state === "sending" ? tr("account.sending") : tr("library.report.send")}</UIButton>
        <UILinkButton type="button" onClick={() => setOpen(false)}>{tr("common.cancel")}</UILinkButton>
      </div>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/* Reader                                                                      */
/* -------------------------------------------------------------------------- */

// The reader is a book of its own: see BookReader.
const Reader = BookReader;

/* -------------------------------------------------------------------------- */
/* Quiz                                                                        */
/* -------------------------------------------------------------------------- */

/* Worded under `library.part.<part>`; drawn with the shared art kit. */
const PART_ART: Record<QuizItem["part"], SvgAssetId> = {
  understand: "kit-question",
  words: "kit-words",
  spell: "kit-letters",
  match: "kit-target",
  opposite: "kit-repeat",
  reading: "kit-sound",
};

const answeredEarly = (item: QuizItem, early: readonly Outcome[]): boolean => item.part !== "spell" && early.some((o) => o.id === item.question.id);

/** Hints for one book's questions, whichever they are spent on. */
const hintsFor = (questions: number): number => (questions > 9 ? 5 : 3);
const HintsLeft = createContext(3);
const keyOf = (item: QuizItem): string => (item.part === "spell" ? item.word.id : item.question.id);

export function Quiz({ book, onLeave, onFinish, preview = false, early = [] }: { book: Passage; onLeave(): void; onFinish(o: Outcome[]): void; preview?: boolean;
  /** Answered while reading: counted, and not asked again. */
  early?: readonly Outcome[] }) {
  const { t: tr } = useT();
  const quiz = useMemo(() => quizOf(book), [book]);
  const recorder = useMemo(() => new BookRecorder(book), [book]);
  /* Questions met in the story are not asked again, unless that would leave none to end the book with. */
  const [known] = useState(() => (quiz.some((q) => !answeredEarly(q, early)) ? [...early] : []));
  const ask = useMemo(() => quiz.filter((q) => !answeredEarly(q, known)), [quiz, known]);
  const [outcomes, setOutcomes] = useState<Outcome[]>(known);
  /* The parts are played in any order the child likes. Each opened part keeps its question on the page,
     so going away and back changes nothing: a wrong answer stays wrong, a hint stays used. */
  const [active, setActive] = useState<QuizItem["part"] | undefined>(ask[0]?.part);
  const [visited, setVisited] = useState<readonly QuizItem["part"][]>(ask[0] ? [ask[0].part] : []);
  const waiting = (part: QuizItem["part"] | undefined, done = outcomes) => ask.find((q) => q.part === part && !done.some((o) => o.part === part && o.id === keyOf(q)));
  const openPart = (part: QuizItem["part"]) => {
    stop();
    setActive(part);
    if (!visited.includes(part)) setVisited([...visited, part]);
  };
  const [hintsLeft, setHintsLeft] = useState(() => hintsFor(quiz.length));
  const [reread, setReread] = useState<{ sentenceId: string | null; highlight: boolean } | null>(null);
  const rereadView = useRef<HTMLElement>(null);
  const rereadOpener = useRef<HTMLElement | null>(null);
  const [hintHost, setHintHost] = useState<HTMLDivElement | null>(null);
  // The verdict on an answer: the same pop-up card the lessons use, so a child
  // meets one way of being told "right" or "not yet" everywhere in Koda.
  const [flash, setFlash] = useState<"right" | "wrong" | null>(null);
  const advance = useRef<number | undefined>(undefined);
  const cur = useRef<Outcome | null>(null);
  const begun = useRef(new Map<string, Outcome>());
  const finished = useRef(false);
  const item = waiting(active);
  const itemKey = item && `${item.part}/${keyOf(item)}`;
  useLayoutEffect(() => {
    if (reread) {
      rereadView.current?.focus({ preventScroll: true });
    } else {
      rereadOpener.current?.focus({ preventScroll: true });
      rereadOpener.current = null;
    }
  }, [reread]);

  useEffect(() => {
    recorder.start(preview ? "preview" : "picker");
    return () => {
      if (!finished.current) recorder.abandon();
    };
  }, [recorder, preview]);

  useEffect(() => {
    if (!item) return;
    const key = `${item.part}/${keyOf(item)}`;
    if (!begun.current.has(key)) begun.current.set(key, { part: item.part, id: keyOf(item), word: item.part === "spell" ? item.word.word : item.part === "words" ? item.question.word : undefined, wrong: 0, hints: 0, reread: false });
    cur.current = begun.current.get(key)!;
    recorder.present(item);
  }, [item, recorder]);

  const readAgain = () => {
    stop();
    rereadOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (cur.current) cur.current.reread = true;
    recorder.support("reveal");
    setReread({ sentenceId: item ? rereadSentence(book, item) : null, highlight: item?.part === "understand" });
  };
  const closeReread = () => {
    stop();
    setReread(null);
  };
  const correct = () => {
    const done = [...outcomes, cur.current!];
    setOutcomes(done);
    // On with this part, then the next one not finished, round to those skipped.
    const at = PARTS.indexOf(cur.current!.part);
    const next = [...PARTS.slice(at), ...PARTS.slice(0, at)].find((part) => waiting(part, done));
    if (next) openPart(next);
    else {
      finished.current = true;
      recorder.complete(starsForBook(done, quiz.length, ScoringAPI.current()));
      onFinish(done);
    }
  };

  // A right answer moves on by itself, and still offers "Next" for a child who wants to go now.
  const right = () => {
    setFlash("right");
    window.clearTimeout(advance.current);
    advance.current = window.setTimeout(() => { setFlash(null); correct(); }, 1600);
  };
  const next = () => { window.clearTimeout(advance.current); setFlash(null); correct(); };
  useEffect(() => () => window.clearTimeout(advance.current), []);

  const doneIn = (part: QuizItem["part"]) => outcomes.filter((o) => o.part === part).length;
  const parts = PARTS.map((p) => ({ p, n: quiz.filter((q) => q.part === p).length })).filter(({ p, n }) => n > 0 || !OPTIONAL_PARTS.has(p));

  const hinted = (level: number) => {
    cur.current!.hints = Math.max(cur.current!.hints, level);
    recorder.support("hint", level);
    setHintsLeft((left) => Math.max(0, left - 1));
  };
  const missed = (given: string) => { cur.current!.wrong++; recorder.answered(waiting(active)!, false, given); };
  const questionFor = (q: QuizItem, host: HTMLElement | null) => {
    const answer = { book, hintHost: host, onRight: (given: string) => { recorder.answered(q, true, given); right(); } };
    const wrong = (given: string) => { missed(given); setFlash("wrong"); };
    if (q.part === "spell") return <SpellQuestion key={keyOf(q)} item={q} {...answer} onWrong={wrong} onHint={hinted} />;
    if (q.part === "understand" || q.part === "words") {
      return (
        <ChoiceQuestion key={keyOf(q)} item={q} {...answer} onWrong={wrong}
          onHint={(level) => {
            hinted(level);
            if (level === 2 && q.part === "words" && q.question.audio) void playBookRecording(q.question.audio);
          }} />
      );
    }
    return (
      // A missed pair is one step of the question, not an answer: the board
      // shows it, and the pop-up waits for the question to be finished.
      <MatchQuestionView key={keyOf(q)} item={q} {...answer} onWrong={missed}
        onHint={(level) => {
          hinted(level);
          if (level === 2) readAgain();
        }} />
    );
  };

  const questionView = (
    <div hidden={reread !== null}>
      <div className="mb-4">
        <UIQuizToolbar onBack={onLeave} onReadAgain={readAgain} hintHostRef={setHintHost} />
      </div>
      {/* The parts as steps: where the child is, what is done, what is next. */}
      <ol className={`mb-4 grid gap-2 ${parts.length === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`} aria-label={tr("library.progress")}>
        {parts.map(({ p, n }) => {
          const state = item?.part === p ? "now" : doneIn(p) >= n ? "done" : "next";
          return (
            <li key={p} aria-current={state === "now" ? "step" : undefined}>
              <button type="button" disabled={!waiting(p) || flash !== null} aria-pressed={state === "now"} onClick={() => openPart(p)} className={`${themeSystem.quiz.step(state)} h-full w-full`}>
              <span className="relative shrink-0">
                <UIArtIcon id={PART_ART[p]} className="h-6 w-6 sm:h-7 sm:w-7" />
                {state === "done" && (
                  <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-emerald-500 text-white ring-2 ring-surface" aria-hidden="true">
                    <Check className="h-3 w-3" strokeWidth={3} />
                  </span>
                )}
              </span>
              <span className="w-full min-w-0 sm:w-auto">
                <span className={themeSystem.quiz.stepLabel}>{tr(`library.part.${p}`)}</span>
                <span className={themeSystem.quiz.stepCount}>{doneIn(p)}/{n}</span>
              </span>
              </button>
            </li>
          );
        })}
      </ol>

      {hintsLeft === 0 && item && item.part !== "understand" && <p role="status" className="mb-4 rounded-2xl bg-violet-50 px-4 py-3 text-sm font-bold text-violet-900 dark:bg-violet-950 dark:text-violet-100">{tr("library.hint.usedUp")}</p>}

      <HintsLeft.Provider value={hintsLeft}>
        {visited.map((part) => {
          const q = waiting(part);
          return q && (
            <section key={part} hidden={part !== active} className={themeSystem.quiz.card}>
              <p className={themeSystem.quiz.eyebrow}>
                {tr("library.questionOf", { n: doneIn(part) + 1, total: quiz.filter((each) => each.part === part).length })}
              </p>
              {questionFor(q, part === active ? hintHost : null)}
            </section>
          );
        })}
      </HintsLeft.Provider>

      {flash && (
        <UIAnswerFlash
          key={`${flash}-${itemKey}-${outcomes.length}`}
          tone={flash === "right" ? "correct" : "tryAgain"}
          title={tr(flash === "right" ? "library.feedback.right" : "library.feedback.notQuite")}
          message={flash === "wrong" ? tr(item?.part === "spell" ? "library.feedback.spellAgain" : "library.feedback.tryAnother") : undefined}
          actionLabel={tr(flash === "right" ? "studio.next" : "studio.tryAgain")}
          onAction={flash === "right" ? next : () => setFlash(null)}
        />
      )}

    </div>
  );
  return (
    <>
      {questionView}
      {reread && (
        <section ref={rereadView} tabIndex={-1} aria-label={tr("library.readAgainTitle", { title: book.title })} className="outline-none">
          <Reader book={book} reread={reread} preview={preview} onBack={closeReread} onReady={closeReread} />
        </section>
      )}
    </>
  );
}

function HintBar({ text, level, levels = 3, onHint, host }: { text: string; level: number; levels?: number; onHint(): void; host: HTMLElement | null }) {
  const { t: tr } = useT();
  const left = useContext(HintsLeft);
  const none = level >= levels || left === 0;
  const label = none ? tr("library.hint.none") : tr("library.hint.button", { count: left });
  const action = (
    <button type="button" onClick={onHint} disabled={none} className={themeSystem.quiz.tool} aria-label={label} title={label}>
      <UIArtIcon id="kit-hint" className="h-7 w-7" />
      {tr("library.hint.title")}
      <span className="grid h-6 min-w-6 place-items-center rounded-full bg-violet-100 px-1.5 text-sm font-extrabold tabular-nums text-violet-900 dark:bg-violet-900 dark:text-violet-100" aria-hidden="true">{left}</span>
    </button>
  );
  return (
    <div className={text ? "mt-4" : ""}>
      {host && createPortal(action, host)}
      {text && <UIGuideBubble compact title={tr("library.hint.title")} message={text} tail="up" />}
    </div>
  );
}

/** Once the word is found: how to read it and its opposite, when the author gave them. */
export function WordNotes({ book, word, className = "mt-2" }: { book: Passage; word: string; className?: string }) {
  const { t: tr } = useT();
  const note = noteFor(book, word);
  if (!note) return null;
  return (
    <dl className={`${className} grid gap-1 rounded-2xl bg-indigo-50 px-4 py-3 text-ink dark:bg-indigo-950 ${kh(book)}`}>
      {note.reading && (
        <div className="flex flex-wrap items-baseline gap-x-2">
          <dt className="text-sm font-bold text-muted">{tr("library.word.readAs", { word })}</dt>
          <dd className="text-xl font-extrabold">{note.reading}</dd>
        </div>
      )}
      {note.opposite && (
        <div className="flex flex-wrap items-baseline gap-x-2">
          <dt className="text-sm font-bold text-muted">{tr("library.word.opposite")}</dt>
          <dd className="text-xl font-extrabold">{note.opposite}</dd>
        </div>
      )}
    </dl>
  );
}

function QuizPrompt({ book, prompt, audio, listenLabel }: { book: Passage; prompt: string; audio?: string; listenLabel: string }) {
  useEffect(() => {
    if (audio) return () => stop();
  }, [audio]);

  return (
    <div className="flex items-center gap-3">
      {audio && (
        <UIButton type="button" variant="secondary" size="icon" className="mt-2 min-h-11 min-w-11 shrink-0"
          aria-label={listenLabel} title={listenLabel} icon={<Volume2 aria-hidden="true" />}
          onClick={() => void playBookRecording(audio)} />
      )}
      <p className={`${themeSystem.quiz.question} ${kh(book)} min-w-0`} lang={book.language}>{prompt}</p>
    </div>
  );
}

function ChoiceQuestion({ book, item, onWrong, onRight, onHint, hintHost }: {
  book: Passage;
  item: Extract<QuizItem, { part: "understand" | "words" }>;
  onWrong(given: string): void;
  onRight(given: string): void;
  onHint(level: number): void;
  hintHost: HTMLElement | null;
}) {
  const { t: tr } = useT();
  const q = item.question;
  const pics = item.part === "words";
  const [wrong, setWrong] = useState<number[]>([]);
  const [out, setOut] = useState<number[]>([]);
  const [right, setRight] = useState(false);
  const [hint, setHint] = useState(0);
  const [hintText, setHintText] = useState("");

  const pick = (i: number) => {
    if (right || wrong.includes(i) || out.includes(i)) return;
    if (q.audio) stop();
    if (i === q.answer) {
      setRight(true);
      playSound("success");
      onRight(q.options[i]);
    } else {
      setWrong((w) => [...w, i]);
      playSound("error");
      onWrong(q.options[i]);
    }
  };
  const nextHint = () => {
    const level = hint + 1;
    setHint(level);
    onHint(level);
    if (level === 1) setHintText(tr("library.hint.sayWord"));
    if (level === 2) setHintText(tr(q.audio ? "library.hint.listenWord" : "library.hint.sayWord"));
    if (level === 3) {
      const candidate = q.options.map((_, i) => i).find((i) => i !== q.answer && !wrong.includes(i) && !out.includes(i));
      if (candidate !== undefined) setOut((o) => [...o, candidate]);
      setHintText(tr("library.hint.ruledOut"));
    }
  };

  const long = !pics && q.options.some((o) => o.length > 22);
  return (
    <div>
      <QuizPrompt book={book} prompt={q.prompt} audio={q.audio} listenLabel={tr(pics ? "library.hearWord" : "library.listenQuestion")} />
      <div className={`mt-4 grid gap-2.5 sm:gap-3 ${pics ? "grid-cols-3" : long ? "" : "sm:grid-cols-3"}`}>
        {q.options.map((o, i) => {
          const isWrong = wrong.includes(i) || out.includes(i);
          const isRight = right && i === q.answer;
          const state = isRight ? "right" : isWrong ? "wrong" : right ? "rest" : "idle";
          const badge = <span className={themeSystem.quiz.badge(state)} aria-hidden="true">{isRight ? <Check strokeWidth={3} /> : isWrong ? <X strokeWidth={3} /> : String.fromCharCode(65 + i)}</span>;
          return (
            <button
              key={i}
              type="button"
              onClick={() => pick(i)}
              disabled={isWrong || right}
              aria-label={`${o}${isWrong ? `, ${tr("library.notThisOne")}` : isRight ? `, ${tr("library.right")}` : ""}`}
              className={`${themeSystem.quiz.choice(state, pics)} ${kh(book)}`}
            >
              {pics ? (
                <>
                  <span className="absolute left-2 top-2 z-10 rounded-xl bg-surface shadow-sm">{badge}</span>
                  <span className={themeSystem.quiz.picture}><Picture name={o} /></span>
                </>
              ) : (
                <>
                  {badge}
                  <span className="min-w-0 flex-1">{o}</span>
                </>
              )}
            </button>
          );
        })}
      </div>
      {right && q.kind === "vocab" && <WordNotes book={book} word={q.word} className="mt-4" />}
      {pics && <HintBar text={hintText} level={hint} onHint={nextHint} host={hintHost} />}
    </div>
  );
}

/**
 * The answers' order on screen: shuffled the same way every time this question
 * is shown, and never left in the order they were written — or the answer to
 * the first question would always be the first answer.
 */
export function matchOrder(id: string, n: number): number[] {
  let seed = [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) || 1;
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (n > 1 && order.every((v, i) => v === i)) order.push(order.shift()!);
  return order;
}

/** "Match each question to its answer": the shared board, with this quiz's sounds, hints and scoring. */
function MatchQuestionView({ book, item, onWrong, onRight, onHint, hintHost }: {
  book: Passage;
  item: Extract<QuizItem, { part: "match" | "opposite" | "reading" }>;
  onWrong(given: string): void;
  onRight(given: string): void;
  onHint(level: number): void;
  hintHost: HTMLElement | null;
}) {
  const { t: tr } = useT();
  const q = item.question;
  const order = useMemo(() => matchOrder(q.id, q.pairs.length), [q.id, q.pairs.length]);
  const [joined, setJoined] = useState<Record<number, number>>({});
  const [hint, setHint] = useState(0);
  const [hintText, setHintText] = useState("");
  const done = Object.keys(joined).length === q.pairs.length;

  const join = (l: number) => {
    if (q.audio) stop();
    const next = { ...joined, [l]: Object.keys(joined).length };
    setJoined(next);
    if (Object.keys(next).length === q.pairs.length) {
      playSound("success");
      onRight(q.pairs.map((pr) => `${pr.left} → ${pr.right}`).join("; "));
    } else playSound("pop");
  };
  const miss = (l: number, r: number) => {
    if (q.audio) stop();
    playSound("error");
    onWrong(`${q.pairs[l].left} → ${q.pairs[r].right}`);
  };
  const nextHint = () => {
    const level = hint + 1;
    setHint(level);
    onHint(level);
    if (level === 1) setHintText(tr("library.hint.matchTap"));
    if (level === 2) setHintText(tr(item.part === "match" ? "library.hint.inStory" : "library.hint.tapWord"));
    if (level === 3) {
      const open = q.pairs.findIndex((_, i) => !(i in joined));
      if (open >= 0) join(open);
      setHintText(tr("library.hint.matchJoined"));
    }
  };

  return (
    <div>
      <QuizPrompt book={book} prompt={q.prompt} audio={q.audio} listenLabel={tr("library.listenQuestion")} />
      <p className="mt-1 text-sm text-muted">{tr(item.part === "match" ? "library.matchHow" : "library.notesQuiz.how")}</p>
      <div className="mt-4">
        <UIMatchPairs
          pairs={q.pairs}
          order={order}
          joined={joined}
          onJoin={join}
          onMiss={miss}
          leftLabel={tr(item.part === "match" ? "library.matchQuestions" : "library.notesQuiz.words")}
          rightLabel={tr(item.part === "opposite" ? "library.notesQuiz.opposites" : item.part === "reading" ? "library.notesQuiz.readings" : "library.matchAnswers")}
          textClassName={kh(book)}
          disabled={done}
        />
      </div>
      <HintBar text={hintText} level={hint} onHint={nextHint} host={hintHost} />
    </div>
  );
}

function SpellQuestion({ book, item, onWrong, onRight, onHint, hintHost }: {
  book: Passage;
  item: Extract<QuizItem, { part: "spell" }>;
  onWrong(given: string): void;
  onRight(given: string): void;
  onHint(level: number): void;
  hintHost: HTMLElement | null;
}) {
  const { t: tr } = useT();
  const w = item.word;
  const ring = useMemo(() => ringOf(w), [w]);
  const [solved, setSolved] = useState(false);
  const [hint, setHint] = useState(0);
  const [hintText, setHintText] = useState("");
  const [traced, setTraced] = useState<string[]>([]);
  const [missed, setMissed] = useState<string[] | null>(null);
  const [coach, setCoach] = useState<string | null>(null);
  const km = book.language === "km";
  const [before, after] = w.gapped.split("___");
  // The hint follows the trace: the next piece needed, or the first again when
  // the trace has gone wrong. A repeated tile (◌ា in សាលា) marks its next copy.
  const next = nextUnit(w.tiles, traced) ?? { unit: w.tiles[0], index: 0 };
  const seen = traced.slice(0, next.index).filter((t) => t === next.unit).length;
  /** Pieces the hints have given, by place in the word: one each, and never the last. */
  const [given, setGiven] = useState<number[]>([]);
  const showing = given.includes(next.index);
  const nextOnRing = ring.map((t, i) => (t === next.unit ? i : -1)).filter((i) => i >= 0)[seen] ?? ring.indexOf(next.unit);
  // Each piece's name, recorded by a person where there is a recording. Fetched
  // when the word comes up, so it is there offline next time.
  useSoundNames("km");
  useEffect(() => {
    if (km) prefetchUnits(ring);
  }, [km, ring]);
  const shownHint =
    coach ??
    (showing
      ? km ? tr("library.hint.nextUnit", { unit: unitCue(next.unit) }) : tr("library.hint.nextLetter")
      : hintText);
  const sentence = book.sentences.find((x) => x.id === w.sentenceId);
  const audio = w.audio ?? sentence?.audio;
  useEffect(() => {
    if (audio) return () => stop();
  }, [audio]);

  const nextHint = () => {
    const level = hint + 1;
    setHint(level);
    onHint(level);
    if (level === 1) {
      if (audio) void playBookRecording(audio);
      setHintText(tr(audio ? "library.hint.listenSentence" : "library.hint.readSentence"));
    }
    setCoach(null);
    if (level >= 2) {
      const at = given.includes(next.index) ? w.tiles.findIndex((_, i) => !given.includes(i)) : next.index;
      setGiven([...given, at]);
      if (km) void sayUnit(w.tiles[at]);
    }
  };

  return (
    <div className="grid gap-1 md:gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start">
      <div>
        <h2 className={`${themeSystem.quiz.question} !mt-1 !text-lg sm:!text-xl`}>{tr("library.finishSentence")}</h2>
        <p className={`mt-3 rounded-2xl bg-surface-muted px-4 py-3 text-xl sm:text-2xl leading-loose text-ink ${kh(book)}`}>
          {audio && (
            <button type="button" onClick={() => void playBookRecording(audio)} aria-label={tr("library.readSentenceToMe")} title={tr("library.readSentenceToMe")} className="mr-2 inline-grid h-11 w-11 place-items-center rounded-full border border-line bg-surface-muted align-middle">
              <Volume2 className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          {before}
          {/*
            * The blank is as wide as the finished word from the start.
            *
            * A blank that grows letter by letter re-wraps the sentence, and the
            * sentence sits above the ring: the ring then moves while a finger is
            * still on it. So the word itself holds the space open, unseen, and
            * the letters land on top of it.
            */}
          <span className="mx-1 inline-grid min-w-20 align-baseline">
            <span aria-hidden="true" className="invisible col-start-1 row-start-1 px-1 font-extrabold">{w.original}</span>
            <span data-gap className={`col-start-1 row-start-1 border-b-4 text-center font-extrabold ${solved ? "border-emerald-600 text-emerald-700 dark:text-emerald-400" : traced.length ? "border-indigo-600 text-indigo-700 dark:text-indigo-300" : "border-indigo-600 text-transparent"}`}>
              {solved ? w.original : traced.length ? traced.join("") : " "}
            </span>
          </span>
          {after}
        </p>
        <div className="mt-4">
          <LetterSlots
            answer={w.tiles}
            traced={traced}
            missed={missed}
            given={given}
            solved={solved}
            display={km ? unitLabel : undefined}
            className={kh(book)}
            label={tr("library.spell.slots", { done: solved ? w.tiles.length : Math.min(traced.length, w.tiles.length), total: w.tiles.length })}
          />
          {/* One line of help or, in Khmer, the word as it forms. Its space is held, so the ring never moves under a finger. */}
          <div className={km ? "mt-2 h-24 md:h-auto" : "mt-2 min-h-6"} data-word-forming-slot={km || undefined}>
            {km && !solved && traced.length > 0 ? <WordForming traced={traced} /> : (
              <p aria-live="polite" className="text-center text-sm font-bold text-muted">
                {!solved && !traced.length && tr(missed ? (missed.some((t, i) => t === w.tiles[i]) ? "library.spell.keepGreen" : "library.spell.tryAgain") : km ? "library.spell.howUnits" : "library.spell.how")}
              </p>
            )}
          </div>
        </div>
        <HintBar text={shownHint} level={hint} levels={Math.min(3, w.tiles.length)} onHint={nextHint} host={hintHost} />
      </div>
      <LetterWheel
        tiles={ring}
        script={book.language === "km" ? "khmer" : "latin"}
        display={book.language === "km" ? unitLabel : undefined}
        label={tr("library.spellMissing")}
        minTiles={Math.min(2, w.tiles.length)}
        autoSubmitAt={w.tiles.length}
        highlight={showing ? nextOnRing : null}
        disabled={solved}
        chip={false}
        words={{ undo: tr("library.spell.undo"), startOver: tr("library.spell.startOver"), shuffle: tr("library.spell.shuffle") }}
        onTraceChange={(labels) => {
          // A piece just chosen is named aloud, as a class spells: "ផ … ជើងស …".
          if (km && labels.length > traced.length) void sayUnit(labels[labels.length - 1]);
          setTraced(labels);
          if (labels.length) { setCoach(null); setMissed(null); }
        }}
        onSubmit={(labels) => {
          if (audio) stop();
          const given = labels.join("");
          if (spellsWord(labels, w.word, book.language)) {
            setSolved(true);
            playSound("success");
            onRight(given);
            return "correct";
          }
          playSound("error");
          setMissed(labels);
          onWrong(given);
          // The right pieces in the drawn order: say the rule, not just ✕.
          if (km) setCoach(orderFeedback(w.tiles, labels));
          return "wrong";
        }}
      />
    </div>
  );
}

/**
 * The Khmer word as it forms, tile by tile: large, with each piece named
 * beneath. When a piece lands on the left of what is there (◌ែ in front of
 * ផ្អ), the note says why — the drawn order and the spelled order part here.
 */
function WordForming({ traced }: { traced: readonly string[] }) {
  const reduce = useReducedMotion() ?? false;
  const note = drawnLeftNote(traced);
  return (
    <div data-word-forming aria-live="polite" className="max-h-full overflow-y-auto rounded-2xl bg-surface-muted px-3 py-1.5 text-center md:h-auto md:overflow-visible">
      <motion.span
        key={traced.length}
        initial={reduce ? false : { scale: 1.12, opacity: 0.55 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 420, damping: 26 }}
        className={`mr-2 inline-block align-middle text-2xl font-bold leading-snug text-ink ${KHMER}`}
      >
        {traced.join("")}
      </motion.span>
      <span className={`align-middle text-sm text-muted ${KHMER}`}>{traced.map(unitCue).join(" · ")}</span>
      {note && <span className={`mt-1 block rounded-xl bg-indigo-50 px-2 py-1 text-sm font-bold text-indigo-900 dark:bg-indigo-950 dark:text-indigo-100 ${KHMER}`}>{note}</span>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Results                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * The end of a book: first, plainly, that it is finished — a banner in the
 * book's own colour with its cover, and the stars — then how each part
 * went, the words worth practising, and what to do next. The parent's summary
 * is there for a grown-up to open, not in the child's way.
 */
export function Results({ book, outcomes, stars = 0, next, onNext, onShelf, onAgain, shelfLabel }: {
  book: Passage; outcomes: Outcome[];
  /** 1 to 3, or none for an author's test run. */
  stars?: number;
  /** The next story in this language not yet finished, if there is one. */
  next?: Passage | null; onNext?(id: string): void;
  onShelf(): void; onAgain(): void;
  /** Where `onShelf` goes, when it is not the Library. */
  shelfLabel?: string;
}) {
  const { t: tr, tNodes } = useT();
  const reduce = useReducedMotion();
  const quiz = quizOf(book);
  // Matching, opposites and reading are optional: a book shows only the parts it has.
  const parts = tally(outcomes, quiz).filter((part) => part.total > 0 || !OPTIONAL_PARTS.has(part.part));
  const need = wordsToPractise(outcomes);
  const tone = COVER[book.category ?? ""] ?? "from-indigo-500 to-indigo-800";
  useEffect(() => {
    if (stars) playSound("levelup");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, on arrival
  const praise = stars === 3 ? "three" : stars === 2 ? "two" : "one";

  return (
    <div className="flex flex-col gap-4">
      <section className={`relative grid overflow-hidden rounded-3xl bg-gradient-to-br text-white sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] ${tone}`}>
        <div className="relative z-10 flex flex-col gap-3 p-5 sm:p-8">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold uppercase tracking-widest text-white">
            <Check className="h-4 w-4" aria-hidden="true" />
            {tr("library.results.eyebrow")}
          </span>
          <h1 className="text-2xl font-extrabold leading-tight text-white sm:text-3xl">
            {tNodes("library.results.finished", { title: <span className={kh(book)}>{book.title}</span> })}
          </h1>
          {stars > 0 && (
            <>
              <div className="flex items-center gap-1.5" role="img" aria-label={tr("library.results.stars", { stars, total: 3 })}>
                {[1, 2, 3].map((n) => (
                  <motion.span key={n}
                    initial={reduce ? false : { scale: 0, rotate: -30 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ delay: reduce ? 0 : 0.15 + n * 0.15, type: "spring", stiffness: 380, damping: 16 }}>
                    <Star className={`h-9 w-9 sm:h-10 sm:w-10 ${n <= stars ? "fill-white text-white drop-shadow" : "text-white/40"}`} aria-hidden="true" />
                  </motion.span>
                ))}
              </div>
              <p className="text-sm font-semibold text-white/90 sm:text-base">{tr(`library.results.praise.${praise}`)}</p>
            </>
          )}
        </div>
        <span className="relative hidden min-h-48 sm:block [mask-image:linear-gradient(to_right,transparent,black_35%)]" aria-hidden="true">
          {isPhoto(book.picture) ? <Picture name={book.picture} fill /> : <span className="absolute inset-6"><Picture name={book.picture} /></span>}
        </span>
      </section>

      {stars > 0 && <FavouritePicture book={book} />}

      <section aria-labelledby="how-you-did">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="how-you-did" className="text-lg font-extrabold text-ink">{tr("library.results.howYouDid")}</h2>
          <span className="text-xs text-muted">{tr("library.results.legend")}</span>
        </div>
        <div className={`grid gap-3 ${parts.length > 3 ? "grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"}`}>
          {parts.map((t) => {
            const all = t.total > 0 && t.firstTry === t.total;
            return (
              <UICard key={t.part} className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-muted">{tr(`library.part.${t.part}`)}</span>
                  {all && <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-500 text-white" aria-hidden="true"><Check className="h-4 w-4" /></span>}
                </div>
                <div className="mt-1 text-3xl font-extrabold tabular-nums text-ink">{t.firstTry}/{t.total}</div>
                <div className="text-xs text-muted">{tr("library.results.firstTry")}</div>
                <div className="mt-3 flex flex-wrap gap-1" aria-hidden="true">
                  {outcomes.filter((o) => o.part === t.part).map((o, i) => (
                    <span key={i} className={`grid h-6 w-6 place-items-center rounded-full text-white ${isFirstTry(o) ? "bg-emerald-500" : "bg-indigo-400"}`}>
                      {isFirstTry(o) ? <Check className="h-3.5 w-3.5" /> : <RotateCcw className="h-3 w-3" />}
                    </span>
                  ))}
                </div>
              </UICard>
            );
          })}
        </div>
      </section>

      {need.length ? (
        <UICard className="p-4">
          <h2 className="text-sm font-extrabold text-ink">{tr("library.results.wordsToPractise")}</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {need.map((w) => <span key={w} className={`rounded-full bg-indigo-50 px-3 py-1 font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 ${kh(book)}`}>{w}</span>)}
          </div>
        </UICard>
      ) : (
        <p className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
          {tr("library.results.nothing")}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {next && onNext ? (
          <>
            <UIButton type="button" variant="primary" size="lg" icon={<BookOpen />} onClick={() => onNext(next.id)} className="sm:w-auto">
              <span>{tr("library.results.nextStory")}: <span className={kh(next)}>{next.title}</span></span>
            </UIButton>
            <UIButton type="button" variant="secondary" size="lg" onClick={onShelf}>{shelfLabel ?? tr("library.results.backToLibrary")}</UIButton>
          </>
        ) : (
          <UIButton type="button" variant="primary" size="lg" onClick={onShelf}>{shelfLabel ?? tr("library.results.backToLibrary")}</UIButton>
        )}
        <UIButton type="button" variant="ghost" size="lg" icon={<RotateCcw />} onClick={onAgain}>{tr("library.results.readItAgain")}</UIButton>
      </div>

      <details className="group rounded-2xl border border-line bg-surface p-4 text-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-bold text-muted">
          {tr("library.results.parentSees")}
          <ChevronDown className="h-4 w-4 transition group-open:rotate-180" aria-hidden="true" />
        </summary>
        <p className="mb-3 mt-2 text-ink">{parentSummary(book, outcomes, quiz)}</p>
        <AskAtHome book={book} />
      </details>
    </div>
  );
}

export default LibraryPage;
