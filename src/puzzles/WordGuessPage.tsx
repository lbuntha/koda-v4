/**
 * Word Guess, as a page inside Learn → Think.
 *
 * One daily word per line (language + number of tiles), the same for every
 * child that day, and practice words for anyone who wants more. Built for a
 * six-year-old and a sixteen-year-old at once: one path down the page (the
 * picture, what to do now, the boxes, the letters, Check), only the row being
 * played, and everything there is to choose behind one button. Colour is never
 * the only signal.
 */

import { ActivityDone } from "../lib/streak";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Check, HelpCircle, House, Lightbulb, RotateCcw, SlidersHorizontal, Trophy, X } from "lucide-react";
import { useT } from "../lib/i18n";
import { themeSystem } from "../lib/themeSystem";
import { playSound } from "../utils/audio";
import { activeLearnerId } from "../lib/learning/learningLog";
import { useAudienceViewer } from "../skills/viewer";
import { UIButton, UIModal, UISelect, UITabs } from "../components/ui";
import { puzzleDay } from "./day";
import { WordGuessRecorder } from "./learning";
import { dailyKey, paidPracticeLeft, readPlay, saveDaily, savePractice, solvedIds, type GameRecord } from "./playStore";
import { dailySnapshot, levelsFor, lineWords, practicePuzzle, refreshDaily, subscribeDaily, todaysPuzzle } from "./store";
import { slotKey, type DailyPuzzle, type PuzzleCategory, type PuzzleLang } from "./types";
import { CategoryIcon } from "./ui/categoryIcon";
import { TileKeyboard, easyTiles } from "./ui/TileKeyboard";
import { WordPicture } from "./ui/WordPicture";
import { TileMark, WordTiles, WordTileStyles } from "./ui/WordTiles";
import { WordGuessResult } from "./ui/WordGuessResult";
import { DiscoveryPlaceHeader } from "../components/learn/DiscoveryPlaceHeader";
import { MAX_GUESSES, keyStates, placedTiles, scoreGuess, solved, tileLabel, tilesOf } from "./wordGuess";

const PREFS = "koda_word_guess_prefs_v1";

interface Prefs {
  lang: PuzzleLang;
  level: Record<PuzzleLang, number>;
  keys: "easy" | "all";
  /** Has finished a game: the colours need no explaining under the boxes any more. */
  seenHelp: boolean;
  /** Practice only: one topic, or "" for every topic. */
  topic: string;
}

/** Where a child starts: the app's language, and a word length for their age. */
export function defaultPrefs(language: string, age: number | null): Prefs {
  const a = age ?? 8;
  return {
    lang: language === "km" ? "km" : "en",
    /* Longer words as children grow: 3 at 6–7, 4 at 8–9, 5 at 10–11, 6 from 12 (Khmer 2 tiles for the very youngest). */
    level: { km: a <= 5 ? 2 : a <= 7 ? 3 : a <= 9 ? 4 : a <= 11 ? 5 : 6, en: a <= 7 ? 3 : a <= 9 ? 4 : a <= 11 ? 5 : 6 },
    keys: a <= 8 ? "easy" : "all",
    seenHelp: false,
    topic: "",
  };
}

function readPrefs(fallback: Prefs): Prefs {
  try {
    const raw = localStorage.getItem(`${PREFS}__${activeLearnerId()}`);
    return raw ? { ...fallback, ...(JSON.parse(raw) as Partial<Prefs>) } : fallback;
  } catch {
    return fallback;
  }
}

function writePrefs(p: Prefs) {
  try {
    localStorage.setItem(`${PREFS}__${activeLearnerId()}`, JSON.stringify(p));
  } catch {
    /* fine */
  }
}

export interface WordGuessPageProps {
  onExit(): void;
}

export const WordGuessPage: React.FC<WordGuessPageProps> = ({ onExit }) => {
  const { t, language } = useT();
  const viewer = useAudienceViewer();
  const snap = useSyncExternalStore(subscribeDaily, dailySnapshot, dailySnapshot);
  const [prefs, setPrefsState] = useState<Prefs>(() => readPrefs(defaultPrefs(language, viewer.age ?? null)));
  const [mode, setMode] = useState<"daily" | "practice">("daily");
  const [practiceId, setPracticeId] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const today = puzzleDay();
  /* Play comes in rounds, so it has an end: 5 words, 3 for the youngest. Then the child chooses — another round, or done for today. */
  const roundSize = roundSizeFor(viewer.age ?? null);
  const [round, setRound] = useState<boolean[]>([]);
  const roundDone = round.length >= roundSize;

  // Opened from further down Home or Learn: start at the top, with the clue and the first row in view.
  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, []);

  useEffect(() => {
    void refreshDaily();
  }, []);

  const setPrefs = (p: Partial<Prefs>) =>
    setPrefsState((old) => {
      const next = { ...old, ...p };
      writePrefs(next);
      return next;
    });

  const levels = levelsFor(snap, prefs.lang);
  const level = levels.includes(prefs.level[prefs.lang]) ? prefs.level[prefs.lang] : (levels[0] ?? 3);
  const slot = useMemo(() => ({ kind: "word-guess" as const, lang: prefs.lang, level }), [prefs.lang, level]);
  const key = slotKey(slot);

  const daily = todaysPuzzle(snap, slot, today);
  const puzzle: DailyPuzzle | null = mode === "daily" ? daily : (snap.puzzles.find((p) => p.id === practiceId) ?? null);

  // A practice word is chosen once per "next word", never on every render, and before the screen is drawn.
  useLayoutEffect(() => {
    if (
      mode !== "practice" ||
      (practiceId && snap.puzzles.some((p) => p.id === practiceId && p.lang === slot.lang && p.level === slot.level))
    )
      return;
    const avoid = new Set([...(daily ? [daily.id] : []), ...readPlay().recent]);
    setPracticeId(practicePuzzle(snap, slot, avoid, Math.random, { topic: prefs.topic, solved: solvedIds() })?.id ?? null);
  }, [mode, practiceId, snap, slot, daily, prefs.topic]);
  const topics = useMemo(() => [...new Set(lineWords(snap, slot).map((p) => p.data.category))].sort(), [snap, slot]);
  const lineIds = useMemo(() => lineWords(snap, slot).map((p) => p.id), [snap, slot]);

  const lengthName = (n: number) => t(prefs.lang === "km" ? "wordGuess.tilesN" : "wordGuess.lettersN", { n: String(n) });
  /** Another word asked for: a finished round is over, so its card does not sit under the new word. */
  const change = () => {
    setPracticeId(null);
    if (roundDone) setRound([]);
  };
  const options = (
    <WordOptions
      isOpen={optionsOpen}
      onClose={() => setOptionsOpen(false)}
      lang={prefs.lang}
      onLang={(lang) => {
        setPrefs({ lang });
        change();
      }}
      lengths={levels.map((n) => ({ id: String(n), label: lengthName(n) }))}
      length={String(level)}
      onLength={(n) => {
        setPrefs({ level: { ...prefs.level, [prefs.lang]: Number(n) } });
        change();
      }}
      keys={prefs.keys}
      onKeys={(keys) => setPrefs({ keys })}
      topics={topics}
      word={mode === "daily" ? TODAY : topics.includes(prefs.topic as PuzzleCategory) ? prefs.topic : ""}
      onWord={(word) => {
        setMode(word === TODAY ? "daily" : "practice");
        if (word !== TODAY) setPrefs({ topic: word });
        change();
      }}
    />
  );
  const header = (
    <DiscoveryPlaceHeader
      title={t("wordGuess.title")}
      subtitle={<RoundDots results={round} size={roundSize} />}
      onBack={onExit}
      actions={
        <>
          <UIButton variant="ghost" size="sm" className="[&_svg]:!size-6" icon={<HelpCircle />} aria-label={t("wordGuess.howTitle")} onClick={() => setHelpOpen(true)}>
            <span className="hidden sm:inline">{t("wordGuess.howTitle")}</span>
          </UIButton>
          <UIButton variant="outline" size="sm" icon={<SlidersHorizontal />} aria-label={`${t("wordGuess.options")}: ${lengthName(level)}`} onClick={() => setOptionsOpen(true)}>
            {lengthName(level)}
          </UIButton>
        </>
      }
    />
  );

  return (
    <div className="flex w-full max-w-4xl flex-col gap-3 pb-6">
      <WordTileStyles />
      {header}

      {!puzzle ? (
        lineIds.length === 0 && <p className={themeSystem.card("default", "p-6 text-center text-body")}>{t("wordGuess.noWords")}</p>
      ) : (
        <Game
          key={`${mode}:${key}:${puzzle.id}`}
          puzzle={puzzle}
          daily={mode === "daily"}
          slot={key}
          day={today}
          keys={prefs.keys}
          explain={!prefs.seenHelp}
          lineIds={lineIds}
          lastInRound={roundDone}
          paused={optionsOpen || helpOpen}
          onFinished={(won) => {
            setPrefs({ seenHelp: true });
            setRound((r) => (r.length >= roundSize ? [won] : [...r, won]));
          }}
          onNext={() => {
            setMode("practice");
            setPracticeId(null);
          }}
        />
      )}

      {roundDone && (
        <RoundDone
          results={round}
          onAgain={() => {
            setRound([]);
            setMode("practice");
            setPracticeId(null);
            window.scrollTo?.({ top: 0, behavior: "smooth" });
          }}
          onFinish={onExit}
        />
      )}
      {options}
      <HowToPlay isOpen={helpOpen} lang={prefs.lang} onClose={() => setHelpOpen(false)} />
    </div>
  );
};

/** Words in a round: 3 for children of 7 and under, 5 from 8. */
export const roundSizeFor = (age: number | null): number => ((age ?? 8) <= 7 ? 3 : 5);

/** Where the child is in the round: a dot per word — solved, missed, this one, still to come. */
const RoundDots: React.FC<{ results: boolean[]; size: number }> = ({ results, size }) => {
  const { t } = useT();
  const done = results.length >= size;
  const at = Math.min(results.length + 1, size);
  return (
    <span
      className="flex items-center gap-2"
      role="status"
      aria-label={done ? t("wordGuess.roundComplete") : t("wordGuess.roundOf", { n: String(at), total: String(size) })}
    >
      <span className="whitespace-nowrap text-sm font-semibold text-muted" aria-hidden>
        {done ? t("wordGuess.roundComplete") : t("wordGuess.roundOf", { n: String(at), total: String(size) })}
      </span>
      <span className="flex gap-1.5" aria-hidden>
        {Array.from({ length: size }, (_, i) => (
          <span
            key={i}
            className={`h-2.5 rounded-full transition-all duration-300 ${
              i < results.length
                ? results[i]
                  ? "w-2.5 bg-emerald-500"
                  : "w-2.5 bg-rose-400"
                : i === results.length
                  ? "w-6 bg-indigo-500"
                  : "w-2.5 bg-slate-200 dark:bg-slate-700"
            }`}
          />
        ))}
      </span>
    </span>
  );
};

/** The end of a round: what they did, then one clear choice. Never a dead end, never a nag. */
const RoundDone: React.FC<{ results: boolean[]; onAgain(): void; onFinish(): void }> = ({ results, onAgain, onFinish }) => {
  const { t } = useT();
  const solved = results.filter(Boolean).length;
  const title =
    solved === results.length ? "wordGuess.roundPerfect" : solved * 2 >= results.length ? "wordGuess.roundGreat" : "wordGuess.roundGood";
  return (
    <section
      ref={(el) => el?.scrollIntoView?.({ behavior: "smooth", block: "center" })}
      className={themeSystem.card("default", "mx-auto w-full max-w-lg koda-celebrate space-y-4 border-2 border-indigo-200 p-6 text-center dark:border-indigo-800")}
      aria-live="polite"
    >
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
        <Trophy className="h-8 w-8" aria-hidden />
      </div>
      <h3 className="text-2xl font-black text-ink">{t(title)}</h3>
      <p className="text-base font-bold text-body">{t("wordGuess.roundSolved", { n: String(solved), total: String(results.length) })}</p>
      <div className="flex justify-center gap-2" aria-hidden>
        {results.map((won, i) => (
          <span
            key={i}
            className={`grid h-9 w-9 place-items-center rounded-full ${won ? "bg-emerald-500 text-white" : "bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300"}`}
          >
            {won ? <Check className="h-5 w-5" /> : <X className="h-5 w-5" />}
          </span>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <UIButton size="lg" icon={<RotateCcw />} onClick={onAgain}>
          {t("wordGuess.anotherRound")}
        </UIButton>
        <UIButton size="lg" variant="outline" icon={<House />} onClick={onFinish}>
          {t("wordGuess.finishToday")}
        </UIButton>
      </div>
      <p className="text-xs font-semibold text-muted">{t("wordGuess.roundBye")}</p>
    </section>
  );
};

/** Today's word, among the topics a child can pick from. */
const TODAY = "today";

/** Everything a child or a grown-up may change about the word, in one place, out of the way of playing. */
const WordOptions: React.FC<{
  isOpen: boolean;
  onClose(): void;
  lang: PuzzleLang;
  onLang(lang: PuzzleLang): void;
  lengths: Array<{ id: string; label: string }>;
  length: string;
  onLength(id: string): void;
  keys: "easy" | "all";
  onKeys(keys: "easy" | "all"): void;
  topics: readonly PuzzleCategory[];
  /** `TODAY`, a topic, or "" for any practice word. */
  word: string;
  onWord(word: string): void;
}> = ({ isOpen, onClose, lang, onLang, lengths, length, onLength, keys, onKeys, topics, word, onWord }) => {
  const { t } = useT();
  const choice = <T extends string>(label: string, items: Array<{ id: T; label: string }>, value: T, onChange: (id: T) => void) =>
    items.length > 1 && (
      <div className="space-y-2">
        <h4 className="text-sm font-bold text-ink">{label}</h4>
        <UITabs label={label} items={items} value={value} onChange={onChange} />
      </div>
    );
  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      title={t("wordGuess.options")}
      maxWidth="max-w-md"
      footer={<UIButton size="lg" fullWidth onClick={onClose}>{t("wordGuess.gotIt")}</UIButton>}
    >
      <div className="space-y-5 pb-2">
        {choice(t("wordGuess.languageLabel"), [{ id: "km", label: "ខ្មែរ" }, { id: "en", label: "English" }], lang, onLang)}
        {choice(t("wordGuess.lengthLabel"), lengths, length, onLength)}
        {choice(t("wordGuess.keysLabel"), [{ id: "easy", label: t("wordGuess.easyKeys") }, { id: "all", label: t("wordGuess.allKeys") }], keys, onKeys)}
        <label className="block space-y-2">
          <span className="block text-sm font-bold text-ink">{t("wordGuess.modeLabel")}</span>
          <UISelect value={word} onChange={(e) => onWord(e.target.value)}>
            <option value={TODAY}>{t("wordGuess.today")}</option>
            <option value="">{t("wordGuess.allTopics")}</option>
            {topics.map((c) => (
              <option key={c} value={c}>{t(`puzzles.category.${c}`)}</option>
            ))}
          </UISelect>
        </label>
      </div>
    </UIModal>
  );
};

/** What the three colours mean, each with the tile it is about. */
const Colours: React.FC<{ className?: string }> = ({ className = "" }) => {
  const { t } = useT();
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-body ${className}`}>
      {(["correct", "present", "absent"] as const).map((state) => (
        <li key={state} className="flex items-center gap-1.5">
          <TileMark state={state} /> {t(`wordGuess.legend.${state}`)}
        </li>
      ))}
    </ul>
  );
};

const HowToPlay: React.FC<{ isOpen: boolean; lang: PuzzleLang; onClose(): void }> = ({ isOpen, lang, onClose }) => {
  const { t } = useT();
  const example = lang === "km" ? tilesOf("ឆ្កែ", "km") : ["d", "o", "g"];
  return (
    <UIModal
      isOpen={isOpen}
      onClose={onClose}
      title={t("wordGuess.howTitle")}
      maxWidth="max-w-md"
      footer={<UIButton size="lg" fullWidth onClick={onClose}>{t("wordGuess.gotIt")}</UIButton>}
    >
      <div className="space-y-4 pb-2">
        <ol className="list-decimal space-y-1.5 pl-5 text-base text-body">
          <li>{t(lang === "km" ? "wordGuess.how1km" : "wordGuess.how1en", { n: String(MAX_GUESSES) })}</li>
          <li>{t("wordGuess.how2")}</li>
          <li>{t("wordGuess.how3")}</li>
        </ol>
        <WordTiles tiles={example} lang={lang} result={["correct", "present", "absent"]} size={52} />
        <Colours className="flex-col" />
      </div>
    </UIModal>
  );
};

interface GameProps {
  puzzle: DailyPuzzle;
  daily: boolean;
  slot: string;
  day: string;
  keys: "easy" | "all";
  /** A child's first game: say what the colours mean under the boxes. */
  explain: boolean;
  /** A window is open over the game: the keyboard belongs to it. */
  paused: boolean;
  onNext(): void;
  /** The game ended this visit (not one reopened already finished). */
  onFinished?(won: boolean): void;
  /** The last word of a round: no "next word" here, the round card offers the choice. */
  lastInRound?: boolean;
  /** Every live word on this line, to count the child's word book. */
  lineIds: readonly string[];
}

const GAP = 6;

/** How much of the screen the keys take below the board: nothing when they sit beside it. */
function keysUnder(board: HTMLElement | null, keys: HTMLElement | null): number {
  if (!board || !keys) return 0;
  return keys.getBoundingClientRect().left < board.getBoundingClientRect().right ? keys.offsetHeight : 0;
}

/**
 * The tile size that lets the rows on screen show at once above the keys:
 * measured from where the board starts and how tall the keys are, so it still
 * fits when a hint adds a line, another guess adds a row, or the phone turns.
 * Never below 32px (still easy to read), never above 64px.
 */
function useTileSize(
  board: React.RefObject<HTMLDivElement | null>,
  keys: React.RefObject<HTMLDivElement | null>,
  n: number,
  rows: number,
): number {
  const [size, setSize] = useState(52);
  useLayoutEffect(() => {
    const fit = () => {
      const box = board.current;
      if (!box) return;
      const byWidth = Math.floor((box.clientWidth - (n - 1) * GAP) / n);
      const room = window.innerHeight - box.getBoundingClientRect().top - window.scrollY - keysUnder(box, keys.current) - 24;
      const byHeight = Math.floor((room - (rows - 1) * GAP) / rows);
      setSize(Math.max(32, Math.min(64, byWidth, byHeight)));
    };
    fit();
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    for (const el of [keys.current, board.current?.previousElementSibling]) if (el) watch?.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      watch?.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [board, keys, n, rows]);
  return size;
}

/**
 * The clue in the language on screen, falling back to the other one. A Khmer
 * word's English clue is its meaning, so it reads "It means “cat”".
 */
export function clueLine(puzzle: DailyPuzzle, ui: string, means: (word: string) => string): string {
  const { km, en } = puzzle.data.clue;
  if (ui === "km" && km) return km;
  if (en) return puzzle.lang === "km" ? means(en) : en;
  return km;
}

const Game: React.FC<GameProps> = ({
  puzzle,
  daily,
  slot,
  day,
  keys,
  explain,
  paused,
  onNext,
  onFinished,
  lastInRound = false,
  lineIds,
}) => {
  const { t, language } = useT();
  const answer = useMemo(() => tilesOf(puzzle.data.word, puzzle.lang), [puzzle]);
  const n = answer.length;
  const [game, setGame] = useState<GameRecord>(() => {
    const saved = daily ? readPlay().daily[dailyKey(slot, day)] : undefined;
    return saved && saved.puzzleId === puzzle.id ? saved : { puzzleId: puzzle.id, rows: [], over: false, won: false, hints: 0 };
  });
  const [current, setCurrent] = useState<string[]>([]);
  const [missing, setMissing] = useState(false);
  const [shake, setShake] = useState(false);
  /* The row being typed. On a phone the pinned keys cover the bottom of the board, so each new row is scrolled to the middle. */
  const board = useRef<HTMLDivElement | null>(null);
  const keysBox = useRef<HTMLDivElement | null>(null);
  const typingRow = useRef<HTMLDivElement | null>(null);
  const rowsPlayed = game.rows.length;
  useEffect(() => {
    const row = typingRow.current;
    if (rowsPlayed === 0 || !row) return;
    /* Land the row just above the pinned keys, not under them; a row already in view stays where it is. */
    row.style.scrollMarginBottom = `${keysUnder(board.current, keysBox.current) + 12}px`;
    row.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  }, [rowsPlayed]);
  const [revealRow, setRevealRow] = useState(-1);
  /** Practice past today's paid words: it still counts as learning, but pays no coins. */
  const [unpaid, setUnpaid] = useState(false);
  /* Was this word already in the child's word book before this game? Read once, before the game can add it. */
  const [solvedBefore] = useState(() => solvedIds().has(puzzle.id));
  const recorder = useRef<WordGuessRecorder | null>(null);
  if (!recorder.current) recorder.current = new WordGuessRecorder(puzzle, !daily);

  /* A shake, a flip, a cheer a moment later: none of them outlives the game. */
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const later = useCallback((run: () => void, ms: number) => {
    timers.current.push(setTimeout(run, ms));
  }, []);

  useEffect(
    () => () => {
      recorder.current?.abandon();
      timers.current.forEach(clearTimeout);
    },
    [],
  );

  const easy = useMemo(() => easyTiles(answer, puzzle.lang, puzzle.id), [answer, puzzle]);
  const states = useMemo(() => keyStates(game.rows), [game.rows]);
  /* Only the guesses made and the row being played: six empty rows are five things to wonder about. */
  const rowsShown = game.rows.length + (game.over ? 0 : 1);
  const size = useTileSize(board, keysBox, n, rowsShown);
  /* What the child already knows, shown faintly in the row they are filling: letters in their place, and the hinted first one. */
  const known = useMemo(() => placedTiles(game.rows, n).map((tile, i) => tile ?? (i === 0 && game.hints >= 2 ? answer[0] : undefined)), [game.rows, game.hints, n, answer]);

  const type = useCallback(
    (tile: string) => {
      if (game.over) return;
      setMissing(false);
      setCurrent((c) => (c.length >= n ? c : [...c, tile]));
    },
    [game.over, n],
  );
  const del = useCallback(() => !game.over && setCurrent((c) => c.slice(0, -1)), [game.over]);

  const check = useCallback(() => {
    if (game.over) return;
    if (current.length < n) {
      setMissing(true);
      setShake(true);
      later(() => setShake(false), 320);
      playSound("error");
      return;
    }
    recorder.current?.begin();
    const result = scoreGuess(current, answer);
    const rows = [...game.rows, { tiles: current, result }];
    const won = solved(result);
    const over = won || rows.length >= MAX_GUESSES;
    const next: GameRecord = {
      ...game,
      rows,
      won,
      over,
      startedAt: game.startedAt ?? Date.now(),
      secs: over ? Math.round((Date.now() - (game.startedAt ?? Date.now())) / 1000) : undefined,
    };
    setGame(next);
    setCurrent([]);
    setRevealRow(rows.length - 1);
    later(() => setRevealRow(-1), 120 * n + 500);
    if (daily) saveDaily(slot, day, next);
    if (over) {
      const past = !daily && paidPracticeLeft(day) === 0;
      setUnpaid(past);
      onFinished?.(won);
      recorder.current?.finish(won, rows.length, past);
      // A finished game counts towards today's goal, like a lesson or a book.
      ActivityDone.announce();
      if (!daily) savePractice(next, day);
      later(() => playSound(won ? "success" : "page"), 120 * n + 200);
    } else {
      playSound("pop");
    }
  }, [game, current, n, answer, daily, slot, day, onFinished, later]);

  // A real keyboard works too, for English.
  useEffect(() => {
    if (paused || game.over) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement)?.closest?.("input,textarea")) return;
      if (e.key === "Enter") {
        // Enter on Hint, Back or any other button presses that button; on a letter it means Check.
        const button = (e.target as HTMLElement)?.closest?.("button");
        if (button && !button.hasAttribute("data-tile")) return;
        e.preventDefault();
        check();
      } else if (e.key === "Backspace") del();
      else if (puzzle.lang === "en" && /^[a-z]$/i.test(e.key)) type(e.key.toLowerCase());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [check, del, type, puzzle.lang, paused, game.over]);

  const hint = () => {
    if (game.over || game.hints >= 2) return;
    recorder.current?.begin();
    recorder.current?.hint(game.hints + 1);
    const next = { ...game, hints: game.hints + 1 };
    setGame(next);
    if (daily) saveDaily(slot, day, next);
  };

  const clueText = clueLine(puzzle, language, (word) => t("wordGuess.means", { word }));
  /* Easy tiles (the youngest, by default) show the picture from the start: a child who cannot read
     the clue yet sees a cat and spells it. With all the letters, the picture is the first hint. */
  const picture = puzzle.data.picture && (keys === "easy" || game.hints >= 1) ? puzzle.data.picture : null;
  const started = rowsPlayed > 0;
  /** The clue in one line: once the boxes need the room, and on a small screen from the start. */
  const compact = started || window.innerHeight <= 700;
  const triesLeft = MAX_GUESSES - rowsPlayed;

  /** A first game says what the colours mean, for the first two guesses. */
  const explaining = explain && started && rowsPlayed <= 2;

  /** The one thing to do now. */
  const say = (): string => {
    if (missing) return t(puzzle.lang === "km" ? "wordGuess.needTiles" : "wordGuess.needLetters", { n: String(n) });
    if (current.length === n) return t("wordGuess.say.check");
    if (triesLeft === 1) return t("wordGuess.lastTry");
    if (!started) return t(picture ? "wordGuess.say.picture" : "wordGuess.say.clue");
    const green = placedTiles(game.rows, n).some(Boolean);
    const purple = game.rows[rowsPlayed - 1].result.includes("present");
    return t(`wordGuess.say.${green && purple ? "both" : green ? "keep" : purple ? "move" : "others"}`);
  };

  const rows = (
    <div ref={board} className="flex w-full flex-col items-center" style={{ gap: GAP }} aria-label={t("wordGuess.board")}>
      {Array.from({ length: rowsShown }, (_, r) => {
        const row = game.rows[r];
        const tiles = Array.from({ length: n }, (_, i) => (row ? row.tiles[i] : current[i]));
        return (
          <div key={r} ref={row ? undefined : typingRow}>
            <WordTiles
              tiles={tiles}
              ghost={row ? undefined : known}
              lang={puzzle.lang}
              result={row?.result}
              size={size}
              reveal={r === revealRow}
              active={!row}
              shake={!row && shake}
            />
          </div>
        );
      })}
    </div>
  );

  if (game.over) {
    return (
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4">
        {rows}
        <WordGuessResult
          puzzle={puzzle}
          game={game}
          daily={daily}
          day={day}
          unpaid={unpaid}
          book={{ solvedBefore, spelled: lineIds.filter((id) => solvedIds().has(id)).length, total: lineIds.length }}
          onNext={onNext}
          hideNext={lastInRound}
        />
      </div>
    );
  }

  return (
    // Wherever the screen is wider than it is tall, the letters sit beside the boxes: both stay big.
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 beside:grid beside:max-w-4xl beside:grid-cols-2 beside:items-center beside:gap-8">
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-3">
          {/* The clue is the star until the first guess, then steps aside for the boxes. */}
          <section className={`flex items-center justify-center gap-3 ${compact ? "" : "flex-col text-center"}`} aria-label={t("wordGuess.clue")}>
            {picture ? (
              <WordPicture id={picture} label={t("wordGuess.picture")} size={compact ? 72 : 136} />
            ) : (
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
                <CategoryIcon category={puzzle.data.category} />
              </span>
            )}
            <div className="min-w-0">
              <div className="text-lg font-bold leading-tight text-ink">{t(`puzzles.category.${puzzle.data.category}`)}</div>
              {game.hints >= 1 && clueText ? <div className="text-base text-body">{clueText}</div> : null}
              {game.hints >= 2 ? <div className="text-base text-body">{t("wordGuess.startsWith", { tile: tileLabel(answer[0], puzzle.lang) })}</div> : null}
            </div>
          </section>
          <p className="text-center text-lg font-bold leading-snug text-indigo-700 dark:text-indigo-300" aria-live="polite">{say()}</p>
        </div>

        {rows}
      </div>

      {/* The keys stay in reach at the bottom of a small screen while the boxes scroll. */}
      <div ref={keysBox} className="sticky bottom-0 z-10 -mx-1 flex flex-col gap-3 bg-canvas px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1">
        {/* One line whose height never changes, so no letter moves under a finger: the Khmer word as it grows, the colours, or the tries left. */}
        <div className={`flex items-center justify-center ${explaining ? "min-h-12" : puzzle.lang === "km" ? "min-h-10 short:min-h-6" : "min-h-5"}`}>
          {puzzle.lang === "km" && current.length > 0 ? (
            <span className="text-2xl font-black leading-normal text-ink short:text-base" aria-live="polite">{current.join("")}</span>
          ) : explaining ? (
            <Colours className="justify-center" />
          ) : (
            started && <span className="text-sm font-semibold text-muted">{t("wordGuess.triesLeft", { n: String(triesLeft) })}</span>
          )}
        </div>
        <TileKeyboard
          lang={puzzle.lang}
          easy={easy}
          states={states}
          mode={keys}
          onTile={type}
          onDelete={del}
          onCheck={check}
          canDelete={current.length > 0}
          canCheck={current.length === n}
          hint={
            <UIButton variant="outline" size="lg" icon={<Lightbulb />} onClick={hint} disabled={game.hints >= 2}>
              {t("wordGuess.hint")}
            </UIButton>
          }
        />
      </div>
    </div>
  );
};
