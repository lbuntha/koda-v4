import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpen, Clock3, Music2, VolumeX } from "lucide-react";
import type { useCalmSound } from "../../lib/calmSounds";
import { formatNumber, useT } from "../../lib/i18n";
import { BookReader } from "../../library/BookReader";
import type { Passage } from "../../library/data/passage";
import { finishBook, finishUnasked, Quiz, Results } from "../../library/LibraryPage";
import { LibraryProgress } from "../../library/progress";
import { quizOf, type Outcome } from "../../library/session";
import { stop } from "../../library/voice";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GlassPanel } from "../../skills/kit/world3d/ui/GlassPanel";
import type { FocusMinutes } from "../focus";
import { CalmSoundPanel } from "../panels/CalmSoundPanel";
import { clockText, minutesOf, readFor, type Stopwatch } from "./stopwatch";
import { useStopwatch } from "./useStopwatch";

const CHIP = "inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600";

/** A book closed part-way: its clock goes on from here. */
export interface ReadingLeft { minutes: FocusMinutes | null; read: number }

/** The small clock: redraws itself each second, so the book under it does not. */
function ReadingClock({ watch, minutes, onUp }: { watch: React.RefObject<Stopwatch>; minutes: FocusMinutes; onUp(): void }) {
  const { t, language } = useT();
  const left = () => Math.max(0, Math.ceil((minutes * 60_000 - readFor(watch.current, Date.now())) / 1000));
  const [seconds, setSeconds] = useState(left);
  useEffect(() => {
    const timer = window.setInterval(() => setSeconds(left()), 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reads the watch through its ref
  }, [minutes]);
  if (seconds === 0) {
    return (
      <button type="button" onClick={onUp} title={t("world.reading.timeUpHint")} className={`${CHIP} bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-100`}>
        <Clock3 className="size-4" aria-hidden />{t("world.reading.timeUp")}
      </button>
    );
  }
  const time = clockText(seconds, (value) => formatNumber(value, language));
  return (
    <span role="timer" aria-live="off" aria-label={t("world.reading.clock", { time })} className="koda-glass inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-bold tabular-nums text-ink">
      <Clock3 className="size-4" aria-hidden />{time}
    </span>
  );
}

/**
 * SC15-03 · Reading a book in the Reading Room: the Library's own reader,
 * questions and results, as a paper book held up in the library. Koda stays in
 * view beside it, reading along, with a clock and the room's sound over the scene.
 * When time is up nothing stops suddenly: the child finishes the page they are
 * on, then chooses Keep reading or Finish. Their page is kept either way.
 */
export function ReadingSession({ book, minutes, before = 0, calm, onTurn, onExit }: {
  book: Passage;
  minutes: FocusMinutes | null;
  /** Time already read of those minutes (ms), when the book was closed for a while. */
  before?: number;
  calm: ReturnType<typeof useCalmSound>;
  /** The child turned a page, or went `back` one: Koda does the same. */
  onTurn?(back: boolean): void;
  /** Back to the room. `left`: the book was only closed part-way, and what is left of the clock. */
  onExit(left?: ReadingLeft): void;
}) {
  const { t, language } = useT();
  const [step, setStep] = useState<"read" | "quiz" | "results">("read");
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [earned, setEarned] = useState(0);
  const [early, setEarly] = useState<Outcome[]>([]);
  const [startPage, setStartPage] = useState(() => LibraryProgress.get(book.id, book.rev)?.page ?? 0);
  const [readings, setReadings] = useState(0);
  const [sounds, setSounds] = useState(false);

  /* Time really spent reading: stops while the app is hidden. */
  const watch = useStopwatch(before);
  const [limit, setLimit] = useState(minutes);
  /** The "time is up" card, with the minutes read. */
  const [upAt, setUpAt] = useState<number | null>(null);
  const [leave, setLeave] = useState(0);
  /** A book with no questions, read to its end: the same card, with nothing left to keep reading. */
  const [ended, setEnded] = useState(false);
  useEffect(() => stop, []);
  const timeUp = () => {
    setSounds(false);
    setUpAt(minutesOf(readFor(watch.current, Date.now())));
  };
  const done = () => onExit();
  /** The ✕ keeps the book for later; Finish does not. */
  const finishing = useRef(false);
  const close = () => onExit(finishing.current ? undefined : { minutes: limit, read: readFor(watch.current, Date.now()) });
  /** On with the book, and no more clock. */
  const keepReading = () => {
    setLimit(null);
    setUpAt(null);
  };
  const at = useRef(startPage);
  const turned = (page: number) => {
    onTurn?.(page < at.current);
    at.current = page;
    if (limit !== null && readFor(watch.current, Date.now()) >= limit * 60_000) timeUp();
  };

  const view = useRef<HTMLDivElement>(null);
  const go = (next: typeof step) => {
    stop();
    setStep(next);
    if (view.current) view.current.scrollTop = 0;
  };
  const readAgain = () => {
    setStartPage(0);
    at.current = 0;
    setReadings(readings + 1);
    go("read");
  };
  const silent = !calm.allowed || calm.sound === "off";
  const soundName = !calm.allowed ? t("world.reading.soundOff") : t(calm.sound === "off" ? "world.reading.quiet" : `world.reading.sounds.${calm.sound}`);
  const covered = upAt !== null || sounds;

  /* Outside the 3D screen, which is always light: a book also opens in the dark. */
  return createPortal(
    <div className="koda-hall-reader pointer-events-none fixed inset-0 z-[45]" data-testid="reading-session" data-step={step}>
      <div className="koda-world-light pointer-events-auto absolute left-3 flex items-center gap-1.5" style={{ top: "calc(0.5rem + env(safe-area-inset-top))" }}>
        {step === "read" && limit !== null && <ReadingClock watch={watch} minutes={limit} onUp={timeUp} />}
        <button type="button" aria-expanded={sounds} aria-label={t("world.reading.soundNow", { sound: soundName })} title={soundName} onClick={() => setSounds(!sounds)} className={`${CHIP} koda-glass min-w-10 justify-center`}>
          {silent ? <VolumeX className="size-4" aria-hidden /> : <Music2 className="size-4" aria-hidden />}
        </button>
      </div>
      <div className="koda-hall-card pointer-events-auto absolute" style={{ "--reader-safe-top": "0px", "--reader-height": "100%" } as React.CSSProperties}>
        <div ref={view} inert={covered} data-koda-library className={`h-full px-3 sm:px-6 ${step === "read" ? "" : "overflow-y-auto pb-10"}`}>
          {step === "read" && (
            <BookReader key={readings} book={book} startPage={startPage} onPage={turned} hold={upAt !== null} leave={leave} asCard onBack={close}
              onReady={(answered) => {
                setEarly(answered);
                if (quizOf(book).length === 0) {
                  finishUnasked(book);
                  setEnded(true);
                  return timeUp();
                }
                LibraryProgress.set(book.id, { stage: "quiz", rev: book.rev });
                go("quiz");
              }} />
          )}
          {step === "quiz" && (
            <Quiz book={book} early={early} onLeave={done}
              onFinish={(result) => {
                setOutcomes(result);
                setEarned(finishBook(book, result));
                go("results");
              }} />
          )}
          {step === "results" && <Results book={book} outcomes={outcomes} stars={earned} onShelf={done} onAgain={readAgain} shelfLabel={t("world.reading.toRoom")} />}
        </div>
      </div>
      {covered && (
        <div className="koda-world-light pointer-events-auto absolute inset-0">
          {upAt !== null ? (
            <GlassPanel title={t("world.reading.readFor", { n: formatNumber(upAt, language) })} closeLabel={t(ended ? "world.reading.toRoom" : "world.reading.keepReading")} onClose={ended ? done : keepReading}>
              <div className="space-y-3">
                <p className="pl-1 text-sm font-semibold text-slate-700">{t(ended ? "world.reading.finished" : "world.reading.saved")}</p>
                {ended ? <GlassButton primary big wide onClick={done}>{t("world.reading.toRoom")}</GlassButton> : (
                  <div className="flex gap-2">
                    <GlassButton primary big className="flex-1" icon={<BookOpen />} onClick={keepReading}>{t("world.reading.keepReading")}</GlassButton>
                    <GlassButton big className="flex-1" onClick={() => { finishing.current = true; keepReading(); setLeave(leave + 1); }}>{t("world.reading.finish")}</GlassButton>
                  </div>
                )}
              </div>
            </GlassPanel>
          ) : (
            <GlassPanel title={t("world.reading.chooseSound")} closeLabel={t("common.close")} onClose={() => setSounds(false)}><CalmSoundPanel calm={calm} /></GlassPanel>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}
