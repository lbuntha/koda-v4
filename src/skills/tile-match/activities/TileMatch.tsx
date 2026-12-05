import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "motion/react";
import { Shuffle, Sparkle, Star, Undo2 } from "lucide-react";
import type { ActivityProps } from "../../types";
import type { ErrorKind } from "../../../lib/learning/events";
import {
  HowToPlay,
  HowToPlayButton,
  SPRING,
  SkillRound,
  isPractice,
  openWith,
  playCopy,
  stagger,
  useHowToPlay,
  useMotionOK,
  useSkillRound,
  type DemoPhase,
} from "../../kit";
import { useT } from "../../../lib/i18n";
import {
  TRAY_SIZE,
  classifyPick,
  clearable,
  freeTiles,
  hintGroup,
  reshuffle,
  trayInsert,
  type Board,
  type PickMistake,
  type Tile,
} from "../internal/board";
import { tx } from "../internal/i18n";
import { buildQuestion, flashText, tileHints, type TileQuestion, type TileSetup } from "../internal/questions";
import { clockText, dayNumber, nextStep, readBest, saveBest, starsFor, today, type Best } from "../internal/records";
import { seededRandom } from "../internal/rng";
import { FaceView } from "./Faces";

/**
 * Tile Match: tap uncovered tiles into a 7-space tray; a group of tiles worth
 * the same clears. One board is one question. Clearing the board is a right
 * answer; a tray that fills with nothing to clear is a miss, and the child can
 * undo out of it or start the board again.
 */

export interface TileParams extends TileSetup {
  question?: TileSetup;
}

const setupOf = (params: TileParams): TileSetup => ({ ...params, ...params.question });
const freshSeed = (): string => Math.random().toString(36).slice(2, 10);

const MISTAKE_KIND: Record<PickMistake, ErrorKind> = {
  look_alike: "reversed",
  near_value: "off_by_one",
  spread: "off_by_more",
};

interface TrayTile {
  tile: Tile;
  /** Cleared, and showing its burst before it goes. */
  leaving: boolean;
}

interface Play {
  qid: string;
  board: Board;
  alive: Set<number>;
  tray: TrayTile[];
  /** Tiles put in the tray and still there, newest last: what Undo takes back. */
  history: number[];
  undos: number;
  shuffles: number;
  /** The tray filled; already reported, and Undo is free until it is not full. */
  full: boolean;
  /** The last mistake noticed, for the board's report. */
  mistake?: PickMistake;
  flash?: { text: string; n: number };
  clears: number;
  /** Times the tray filled on this board, and whether the worked hint was opened: what costs stars. */
  fulls: number;
  helped: boolean;
  /** When this board started, for its time. */
  started: number;
}

/* ---------- tile size ---------- */

function useWidth(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setWidth(el.clientWidth);
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

/* ---------- pieces ---------- */

const TILE_FACE =
  "relative grid h-full w-full place-items-center overflow-hidden rounded-[0.55em] border-2 border-b-[0.32em] border-[#e7dcc6] bg-[#fffaf0] text-indigo-950 shadow-[0_0.12em_0.3em_rgba(30,27,75,0.25)]";

const TileFace: React.FC<{ tile: Tile; dim?: boolean; glow?: boolean; pulse?: boolean; motionOK: boolean }> = ({ tile, dim, glow, pulse, motionOK }) => (
  <span className={`${TILE_FACE} ${glow ? "ring-4 ring-violet-500 ring-offset-1" : ""} ${pulse ? "ring-4 ring-sky-500" : ""}`}>
    <motion.span
      key={tile.face.text}
      className="absolute inset-0 grid place-items-center overflow-hidden leading-none [&>svg]:block"
      initial={motionOK ? { rotateY: 90, opacity: 0 } : false}
      animate={{ rotateY: 0, opacity: 1 }}
      transition={SPRING.settle}
    >
      <FaceView face={tile.face} />
    </motion.span>
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 bg-indigo-950 transition-opacity duration-200 ${dim ? "opacity-55" : "opacity-0"}`}
    />
  </span>
);

const Sparkles: React.FC = () => (
  <span aria-hidden="true" className="pointer-events-none absolute inset-0">
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return (
        <motion.span
          key={i}
          className={`absolute left-1/2 top-1/2 h-2 w-2 rounded-full ${i % 2 ? "bg-violet-500" : "bg-sky-400"}`}
          initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
          animate={{ x: Math.cos(a) * 34, y: Math.sin(a) * 34, opacity: 0, scale: 0.4 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        />
      );
    })}
  </span>
);

/* ---------- the activity ---------- */

export const TileMatch: React.FC<ActivityProps<TileParams>> = ({ params, koda, onComplete, lesson }) => {
  useT();
  const motionOK = useMotionOK();
  const setup = useMemo(() => setupOf(params), [params]);
  const copy = playCopy(params);
  const practising = isPractice(setup);
  const total = setup.questionsPerRound ?? 3;
  const region = koda.ui.region;
  const speechEnabled = koda.config.isEnabled("audio_speech", true);
  const soundEnabled = koda.config.isEnabled("sound_chimes", true);
  const hapticsEnabled = koda.config.isEnabled("haptic_feedback", true);
  const undoLimit = Math.max(0, Math.round(Number(koda.config.get("undos", 2))));
  const shuffleLimit = Math.max(0, Math.round(Number(koda.config.get("shuffles", 1))));

  /* New boards every play; the same index in one play gives the same board.
     The daily board is the same for everyone all day, replays included. */
  const day = useMemo(() => today(), []);
  const daily = Boolean(setup.daily);
  const seed = useRef(daily ? `daily-${day}` : setup.seed ?? freshSeed());
  const furthest = useRef(0);
  const asked = useRef(new Map<number, TileQuestion>());
  /* Boards grow after a clean clear and shrink after a hard one (teaching lessons only). */
  // A given seed means a race or a fixed preview: every player must get the same boards,
  // so boards only adapt then when asked to outright.
  const adapts = !practising && !daily && (setup.seed ? setup.adapt === true : setup.adapt !== false);
  const step = useRef(0);
  /* Each board's stars and seconds this round, for the round's score. */
  const results = useRef(new Map<number, { stars: number; seconds: number }>());
  const recordId = daily ? `daily:${day}:${lesson?.id ?? "board"}` : lesson?.id ?? "preview";
  const [best, setBest] = useState<Best | null>(() => readBest(recordId));
  const nextQuestion = useCallback((index: number) => {
    if (index === 1 && furthest.current > 1) {
      if (!daily) seed.current = freshSeed();
      asked.current = new Map();
      step.current = 0;
      results.current = new Map();
    }
    furthest.current = Math.max(furthest.current, index);
    const known = asked.current.get(index);
    if (known) return known;
    const q = buildQuestion(setup, index, seed.current, region, {
      step: adapts ? step.current : 0,
      offset: daily ? dayNumber(day) : 0,
    });
    asked.current.set(index, q);
    return q;
  }, [setup, region, adapts, daily, day]);

  const round = useSkillRound({
    koda,
    totalQuestions: total,
    levelNumber: lesson?.levelNumber ?? 1,
    intro: practising ? undefined : copy.audioPrompt,
    resumable: practising,
    nextQuestion,
    onComplete,
  });
  const q = round.question as TileQuestion;

  const fresh = useCallback((): Play => ({
    qid: q.id,
    board: q.board,
    alive: new Set(q.board.tiles.map((t) => t.id)),
    tray: [],
    history: [],
    undos: undoLimit,
    shuffles: shuffleLimit,
    full: false,
    clears: 0,
    fulls: 0,
    helped: false,
    started: Date.now(),
  }), [q, undoLimit, shuffleLimit]);
  const [stored, setStored] = useState<Play>(fresh);
  const play = stored.qid === q.id ? stored : fresh();
  const playRef = useRef(play);
  playRef.current = play;
  const set = useCallback((next: Play) => {
    playRef.current = next;
    setStored(next);
  }, []);

  const [nudge, setNudge] = useState<string | null>(null);
  const nudgeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => {
    clearTimeout(nudgeTimer.current);
    timers.current.forEach(clearTimeout);
  }, []);

  /* The match pill stays long enough to read, then goes. */
  const [spentFlash, setSpentFlash] = useState<string | null>(null);
  const flashId = stored.flash ? `${stored.qid}-${stored.flash.n}` : null;
  useEffect(() => {
    if (!flashId) return;
    const t = setTimeout(() => setSpentFlash(flashId), 1800);
    return () => clearTimeout(t);
  }, [flashId]);

  const locked = Boolean(round.feedback);
  const board = play.board;
  const holding = play.tray.filter((t) => !t.leaving).map((t) => t.tile);
  const free = useMemo(() => new Set(freeTiles(board, play.alive)), [board, play.alive]);

  /* ---------- voice, sound, touch ---------- */

  const say = (line: string) => {
    if (practising || !speechEnabled) return;
    void koda.speech.say(line, { rate: koda.config.get("speechRate", 1) });
  };
  const tell = (line: string, spoken = false) => {
    setNudge(line);
    clearTimeout(nudgeTimer.current);
    nudgeTimer.current = setTimeout(() => setNudge(null), 2600);
    if (spoken) say(line);
  };
  const sound = (name: "pop" | "clink" | "success" | "error" | "hint") => {
    if (soundEnabled && koda.sound.isEnabled()) koda.sound.play(name);
  };
  const buzz = (ok: boolean) => {
    if (!hapticsEnabled) return;
    if (ok) koda.haptics.success();
    else koda.haptics.pulse("error");
  };

  /* ---------- moves ---------- */

  const take = (id: number) => {
    const p = playRef.current;
    if (locked || p.full || !p.alive.has(id) || !free.has(id)) return;
    if (p.tray.filter((t) => !t.leaving).length >= TRAY_SIZE) return;
    const tile = p.board.tiles[id];
    const mistake = classifyPick(p.board, p.tray.filter((t) => !t.leaving).map((t) => t.tile), tile);
    const alive = new Set(p.alive);
    alive.delete(id);
    const tray = trayInsertLive(p.tray, tile);
    const clear = clearable(p.board, tray.filter((t) => !t.leaving).map((t) => t.tile));
    let next: Play = { ...p, alive, tray, history: [...p.history, id], mistake: mistake ?? p.mistake };
    sound("pop");

    if (clear) {
      const ids = new Set(clear.map((t) => t.id));
      next = {
        ...next,
        tray: tray.map((t) => (ids.has(t.tile.id) ? { ...t, leaving: true } : t)),
        history: next.history.filter((h) => !ids.has(h)),
        clears: p.clears + 1,
        flash: { text: flashText(p.board, clear) || tx(`match.${p.clears % 4}`), n: p.clears + 1 },
      };
      sound("success");
      buzz(true);
      if (next.alive.size > 0 || next.tray.some((t) => !t.leaving)) say(tx(`match.${p.clears % 4}`));
      timers.current.push(setTimeout(() => {
        const now = playRef.current;
        if (now.qid !== p.qid) return;
        set({ ...now, tray: now.tray.filter((t) => !ids.has(t.tile.id)) });
      }, motionOK ? 520 : 60));
    } else if (mistake && !practising) {
      tell(mistakeLine(mistake, tile, p.board));
      sound("hint");
    }

    const live = next.tray.filter((t) => !t.leaving).length;
    if (!clear && live >= TRAY_SIZE) {
      next = { ...next, full: true, fulls: next.fulls + 1 };
      set(next);
      sound("error");
      buzz(false);
      round.submit({
        correct: false,
        given: `tray full with ${next.alive.size} tiles left`,
        expected: q.expected,
        errorKind: next.mistake ? MISTAKE_KIND[next.mistake] : "off_by_more",
        title: tx("tray.fullTitle"),
        message: tx("tray.fullMessage"),
      });
      say(`${tx("tray.fullTitle")} ${tx("tray.fullMessage")}`);
      return;
    }
    if (!clear && live === TRAY_SIZE - 1) {
      tell(tx("tray.oneLeft"), true);
      sound("hint");
    }
    set(next);
  };

  /* The board is cleared once nothing is on it and nothing is waiting in the tray. */
  const cleared = play.alive.size === 0 && holding.length === 0;
  const reported = useRef<string | null>(null);
  useEffect(() => {
    if (!cleared || locked || reported.current === q.id) return;
    reported.current = q.id;
    const stars = starsFor(play.fulls, play.helped);
    const seconds = (Date.now() - play.started) / 1000;
    results.current.set(round.index, { stars, seconds });
    if (adapts) step.current = nextStep(q.step, stars);
    // The round's score, once its last board is cleared.
    let message = tx("stars.message", { n: stars, time: clockText(seconds) });
    if (round.index >= total) {
      const all = [...results.current.values()];
      const score: Best = { stars: all.reduce((a, r) => a + r.stars, 0), of: total * 3, seconds: Math.round(all.reduce((a, r) => a + r.seconds, 0)) };
      const before = best;
      if (saveBest(recordId, score)) {
        setBest(score);
        if (before) message = `${message} ${tx("stars.newBest")}`;
      }
      if (daily) message = `${message} ${tx("daily.tomorrow")}`;
    }
    const t = setTimeout(() => {
      round.submit({
        correct: true,
        given: `cleared ${q.board.tiles.length} tiles`,
        expected: q.expected,
        title: tx(`stars.title${stars}`),
        message,
      });
      say(tx(`stars.title${stars}`));
    }, motionOK ? 650 : 80);
    timers.current.push(t);
  });

  const undo = () => {
    const p = playRef.current;
    const id = p.history[p.history.length - 1];
    if (locked || id === undefined || (!p.full && p.undos <= 0)) return;
    const alive = new Set(p.alive);
    alive.add(id);
    set({
      ...p,
      alive,
      tray: p.tray.filter((t) => t.tile.id !== id),
      history: p.history.slice(0, -1),
      undos: p.full ? p.undos : p.undos - 1,
      full: false,
    });
    sound("clink");
  };

  const shuffleBoard = () => {
    const p = playRef.current;
    if (locked || p.full || p.shuffles <= 0 || p.alive.size < 2) return;
    const next = reshuffle(p.board, p.alive, p.tray.filter((t) => !t.leaving).map((t) => t.tile), seededRandom(`${q.id}-shuffle-${p.shuffles}-${p.alive.size}`));
    // Tiles in the tray keep their faces: copy them across.
    const tiles = next.tiles.map((t) => (p.alive.has(t.id) ? t : p.board.tiles[t.id]));
    set({ ...p, board: { ...next, tiles }, shuffles: p.shuffles - 1, flash: { text: tx("shuffle"), n: p.clears + 1000 + p.shuffles } });
    say(tx("shuffle"));
    sound("clink");
  };

  const startOver = () => {
    reported.current = null;
    set(fresh());
  };

  /* ---------- hints ---------- */

  // The hint looks ahead for a way to clear the board: work it out once per board state, not every redraw.
  const hintRungs = useMemo(
    () => (practising ? [] : tileHints(board, play.alive, play.tray.filter((t) => !t.leaving).map((t) => t.tile))),
    [practising, board, play.alive, play.tray],
  );
  const ladder = practising ? [] : openWith(copy.kidTip, hintRungs);
  const workedOpen = !practising && round.hint.open && round.hint.level >= ladder.length && ladder.length > 0;
  const hintIds = useMemo(
    () => (workedOpen ? hintGroup(board, play.alive, play.tray.filter((t) => !t.leaving).map((t) => t.tile)) ?? [] : []),
    [workedOpen, board, play.alive, play.tray],
  );
  const glow = new Set(hintIds);
  const pulseKey = !practising && round.hint.open && round.hint.level === ladder.length - 1 ? holding[0]?.key : undefined;
  /* Opening the worked hint costs a star on this board. */
  useEffect(() => {
    if (workedOpen && !playRef.current.helped) set({ ...playRef.current, helped: true });
  });
  const liveStars = starsFor(play.fulls, play.helped);

  /* Say so when a board grows or shrinks to fit. */
  const toldStep = useRef<string | null>(null);
  useEffect(() => {
    if (toldStep.current === q.id || round.index === 1) return;
    toldStep.current = q.id;
    // Compare the boards themselves: a bigger size range can still deal the same size.
    const prev = asked.current.get(round.index - 1);
    if (!prev) return;
    const before = prev.board.tiles.length;
    const now = q.board.tiles.length;
    // Good news and a gentler board both go in the white pill, never the "Not yet" strip.
    const line = now > before && q.step > 0 ? tx("adapt.up") : now < before && q.step < 0 ? tx("adapt.down") : null;
    if (!line) return;
    set({ ...playRef.current, qid: q.id, flash: { text: line, n: 5000 } });
    say(line);
  });

  /* ---------- layout ---------- */

  const [wrapRef, width] = useWidth();
  const maxCol = Math.max(...board.tiles.map((t) => t.slot.col));
  const maxRow = Math.max(...board.tiles.map((t) => t.slot.row));
  const maxLayer = Math.max(...board.tiles.map((t) => t.slot.layer));
  const cols = maxCol / 2 + 1;
  const rows = maxRow / 2 + 1;
  const lift = 4;
  const tile = Math.max(38, Math.min(60, Math.floor(((width || 360) - 40) / cols), Math.floor(320 / rows)));
  const boardW = cols * tile;
  const boardH = rows * tile + maxLayer * lift;
  const order = [...board.tiles].sort((a, b) => a.slot.layer - b.slot.layer || a.slot.row - b.slot.row || a.slot.col - b.slot.col);
  const traySlot = Math.max(36, Math.min(54, Math.floor(((width || 360) - 6 * 6 - 40) / TRAY_SIZE)));

  const demo = useHowToPlay(koda.skillId, !practising && !setup.seed);

  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={tx("title")}
      round={round}
      totalQuestions={total}
      prompt={q.prompt ?? ""}
      onExit={() => koda.ui.exit()}
      hints={ladder}
      iconName="layers"
      iconTone="purple"
      nudge={nudge}
      onStartOver={!locked && play.history.length + play.clears > 0 ? startOver : undefined}
      onReadAloud={practising || !speechEnabled ? undefined : () => {
        round.useSupport("audio_replay");
        void koda.speech.say(q.prompt ?? "", { rate: koda.config.get("speechRate", 1) });
      }}
    >
      <MotionConfig reducedMotion="user">
        <LayoutGroup id={q.id}>
          <div ref={wrapRef} className="mx-auto flex w-full max-w-lg flex-col items-center gap-3">
            {/* The game panel: a deep indigo stage with the board and the tray on it */}
            <div className="isolate w-full rounded-[1.75rem] bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-700 p-2.5 shadow-lg shadow-indigo-900/25 dark:from-indigo-800 dark:via-indigo-900 dark:to-violet-950">
            <div className="mb-2 flex items-center justify-between gap-2 px-1.5">
              <span className="flex items-center gap-1.5 text-lg font-black uppercase tracking-wide text-white drop-shadow-sm">
                <Sparkle className="h-4 w-4 fill-sky-300 text-sky-300" aria-hidden="true" />
                {tx("game.title")}
              </span>
              <span className="flex items-center gap-1.5">
                {!practising && (
                  <span className="flex items-center gap-0.5 rounded-full bg-white/15 px-2 py-1" role="img" aria-label={tx("stars.live", { n: liveStars })} data-testid="tile-stars">
                    {[1, 2, 3].map((i) => (
                      <motion.span key={i} animate={{ scale: i <= liveStars ? 1 : 0.8, opacity: i <= liveStars ? 1 : 0.45 }} transition={SPRING.settle}>
                        <Star className={`h-3.5 w-3.5 ${i <= liveStars ? "fill-sky-300 text-sky-300" : "text-white/60"}`} aria-hidden="true" />
                      </motion.span>
                    ))}
                  </span>
                )}
                <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-black text-white">
                  {daily ? tx("daily.badge") : tx("game.board", { n: round.index, total })}
                </span>
              </span>
            </div>
            {best && (
              <p className="-mt-1 mb-1.5 px-1.5 text-xs font-bold text-white/80" data-testid="tile-best">
                {tx("stars.best", { n: best.stars, of: best.of, time: clockText(best.seconds) })}
              </p>
            )}
            {/* The board */}
            <div className="w-full rounded-3xl bg-white/12 p-2 ring-1 ring-white/15">
              <div
                role="group"
                aria-label={tx("board.label")}
                className="relative mx-auto"
                style={{ width: boardW, height: boardH, fontSize: tile * 0.34 }}
              >
                {order.filter((t) => play.alive.has(t.id)).map((t, i) => {
                  const isFree = free.has(t.id);
                  const style: React.CSSProperties = {
                    left: (t.slot.col / 2) * tile,
                    top: (t.slot.row / 2) * tile + (maxLayer - t.slot.layer) * lift,
                    width: tile,
                    height: tile,
                    zIndex: t.slot.layer * 100 + t.slot.row,
                  };
                  const enter = motionOK
                    ? { initial: { y: -28, opacity: 0 }, animate: { y: 0, opacity: 1 }, transition: { ...SPRING.enter, delay: stagger(i, 0.02, 0.6) } }
                    : {};
                  if (!isFree) {
                    return (
                      <motion.div key={t.id} layoutId={`tile-${t.id}`} aria-hidden="true" className="absolute p-[3px]" style={style} {...enter}>
                        <TileFace tile={t} dim motionOK={motionOK} />
                      </motion.div>
                    );
                  }
                  return (
                    <motion.button
                      key={t.id}
                      layoutId={`tile-${t.id}`}
                      type="button"
                      aria-label={glow.has(t.id) ? tx("board.glow", { face: t.face.text }) : tx("board.tile", { face: t.face.text })}
                      data-tile={t.id}
                      onClick={() => take(t.id)}
                      whileTap={{ scale: 0.94 }}
                      className="absolute p-[3px] focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-500 rounded-xl"
                      style={style}
                      {...enter}
                    >
                      <TileFace tile={t} glow={glow.has(t.id)} motionOK={motionOK} />
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* What just matched: floats over the board's lower edge, so it takes no room */}
            <div className="pointer-events-none relative z-[500] flex h-2 w-full items-center justify-center" aria-live="polite">
              <AnimatePresence mode="wait">
                {play.flash?.text && `${play.qid}-${play.flash.n}` !== spentFlash && (
                  <motion.p
                    key={play.flash.n}
                    initial={{ opacity: 0, y: 8, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={SPRING.enter}
                    className="rounded-full bg-white px-4 py-1.5 text-center text-base font-black text-violet-700 shadow-md"
                    data-testid="tile-flash"
                  >
                    {play.flash.text}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            {/* The tray */}
            <motion.div
              role="list"
              aria-label={tx("tray.label", { n: holding.length })}
              className={`flex w-full justify-center gap-1.5 rounded-2xl border-2 p-1.5 ${holding.length >= TRAY_SIZE - 1 ? "border-rose-300 bg-rose-500/30" : "border-transparent bg-indigo-950/50"}`}
              animate={holding.length === TRAY_SIZE - 1 && motionOK ? { scale: [1, 1.02, 1] } : { scale: 1 }}
              transition={{ duration: 0.9, repeat: holding.length === TRAY_SIZE - 1 ? Infinity : 0 }}
              style={{ fontSize: traySlot * 0.34 }}
            >
              {Array.from({ length: TRAY_SIZE }, (_, i) => {
                const item = play.tray[i];
                return (
                  <div key={i} role="listitem" aria-label={item ? item.tile.face.text : tx("tray.empty")} className="relative rounded-xl bg-indigo-950/40 dark:bg-black/30" style={{ width: traySlot, height: traySlot }}>
                    {item && (
                      <motion.div
                        layoutId={`tile-${item.tile.id}`}
                        className="absolute inset-0 p-[2px]"
                        transition={item.leaving ? { duration: 0.45, ease: "easeIn", times: [0, 0.35, 1] } : SPRING.settle}
                        animate={item.leaving ? { scale: [1, 1.18, 0], opacity: [1, 1, 0] } : { scale: 1, opacity: 1 }}
                      >
                        <TileFace tile={item.tile} pulse={pulseKey !== undefined && item.tile.key === pulseKey && !item.leaving} motionOK={motionOK} />
                        {item.leaving && motionOK && <Sparkles />}
                      </motion.div>
                    )}
                  </div>
                );
              })}
            </motion.div>
            </div>

            {/* Undo and Shuffle */}
            <div className="flex items-center justify-center gap-3">
              <ToolButton
                label={tx("button.undo")}
                left={play.full ? undefined : play.undos}
                disabled={locked || play.history.length === 0 || (!play.full && play.undos <= 0)}
                onClick={undo}
                icon={<Undo2 className="h-5 w-5" />}
              />
              <ToolButton
                label={tx("button.shuffle")}
                left={play.shuffles}
                disabled={locked || play.full || play.shuffles <= 0 || play.alive.size < 2}
                onClick={shuffleBoard}
                icon={<Shuffle className="h-5 w-5" />}
              />
              {!practising && <HowToPlayButton onClick={demo.show} />}
            </div>
          </div>
        </LayoutGroup>
      </MotionConfig>
      <HowToPlay
        open={demo.open}
        steps={DEMO_STEPS()}
        scene={(step, phase) => <DemoScene step={step} phase={phase} />}
        onClose={demo.close}
        speak={speechEnabled ? (line) => void koda.speech.say(line) : undefined}
        title={tx("howto.title")}
      />
    </SkillRound>
  );
};

/** Put a tile in the tray beside others of its kind. */
function trayInsertLive(tray: TrayTile[], tile: Tile): TrayTile[] {
  const tiles = trayInsert(tray.map((t) => t.tile), tile);
  return tiles.map((t) => tray.find((x) => x.tile.id === t.id) ?? { tile: t, leaving: false });
}

function mistakeLine(mistake: PickMistake, tile: Tile, board: Board): string {
  if (mistake === "spread") return tx("oops.spread");
  return tx(`oops.${mistake}`, { face: tile.face.text, value: board.groups[tile.group].value });
}

const ToolButton: React.FC<{ label: string; left?: number; disabled: boolean; onClick(): void; icon: React.ReactNode }> = ({ label, left, disabled, onClick, icon }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={left === undefined ? label : `${label}, ${tx("button.left", { n: left })}`}
    className="relative inline-flex min-h-12 min-w-12 items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 border-violet-200 bg-surface px-4 text-sm font-black text-violet-700 shadow-sm transition active:translate-y-0.5 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-violet-900 dark:text-violet-200"
  >
    {icon}
    <span>{label}</span>
    {left !== undefined && (
      <span aria-hidden="true" className="absolute -right-2 -top-2 grid h-6 min-w-6 place-items-center rounded-full bg-violet-600 px-1 text-xs font-black text-white">{left}</span>
    )}
  </button>
);

/* ---------- How to play ---------- */

const DEMO_STEPS = () => [
  { caption: tx("howto.1"), hand: [[0.5, 0.3]] as const, taps: 1 },
  { caption: tx("howto.2"), hand: [[0.25, 0.3]] as const, taps: 1 },
  { caption: tx("howto.3"), hand: [[0.75, 0.3]] as const, taps: 1, holdMs: 2000 },
];

const DEMO_FACES = ["3 + 4", "7", "5 + 2"];

/** Three tiles on top, a tray below; each step moves one into the tray, the last clears them. */
const DemoScene: React.FC<{ step: number; phase: DemoPhase }> = ({ step, phase }) => {
  const taken = step + (phase === "done" ? 1 : 0);
  const order = [1, 0, 2];
  const inTray = order.slice(0, taken);
  const clearedAll = taken >= 3;
  const box = "grid h-12 w-12 place-items-center rounded-xl border-2 border-b-4 border-[#e7dcc6] bg-[#fffaf0] text-sm font-black text-indigo-950";
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-6 p-4">
      <div className="flex gap-3">
        {DEMO_FACES.map((f, i) => (
          <span key={f} className={`${box} ${inTray.includes(i) ? "opacity-0" : ""}`}>{f}</span>
        ))}
      </div>
      <div className="flex h-14 items-center gap-1.5 rounded-2xl bg-indigo-900/90 p-1.5">
        {clearedAll ? (
          <span className="px-4 text-base font-black text-white">3 + 4 = 5 + 2 = 7</span>
        ) : (
          Array.from({ length: 5 }, (_, i) => (
            <span key={i} className="h-11 w-11 rounded-lg bg-indigo-950/40">
              {inTray[i] !== undefined && <span className={`${box} h-11 w-11`}>{DEMO_FACES[inTray[i]]}</span>}
            </span>
          ))
        )}
      </div>
    </div>
  );
};
