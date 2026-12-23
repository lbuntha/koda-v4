import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, Clock3, Music2, VolumeX } from "lucide-react";
import { KodaFace } from "../../components/KodaFace";
import type { useCalmSound } from "../../lib/calmSounds";
import { formatNumber, useT } from "../../lib/i18n";
import type { KodaAvatarId } from "../../lib/kodaAvatarIds";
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
import { minutesOf, readFor, runWatch, startWatch, stopWatch, type Stopwatch } from "./stopwatch";

const CHIP = "inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600";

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
  const n = (value: number) => formatNumber(value, language);
  const time = `${n(Math.floor(seconds / 60))}:${n(seconds % 60).padStart(2, n(0))}`;
  return (
    <span role="timer" aria-live="off" aria-label={t("world.reading.clock", { time })} className="inline-flex min-h-10 items-center gap-1.5 px-1 text-sm font-bold tabular-nums text-muted">
      <Clock3 className="size-4" aria-hidden />{time}
    </span>
  );
}

/**
 * SC15-03 · Reading a book in the Reading Room: the Library's own reader,
 * questions and results under a slim bar with a clock and the room's sound.
 * When time is up nothing stops suddenly: the child finishes the page they are
 * on, then chooses Keep reading or Finish. Their page is kept either way.
 */
export function ReadingSession({ book, minutes, avatar, calm, onAwardXp, onExit }: {
  book: Passage;
  minutes: FocusMinutes | null;
  avatar: KodaAvatarId;
  calm: ReturnType<typeof useCalmSound>;
  onAwardXp?(amount: number): void;
  /** Back to the room. */
  onExit(): void;
}) {
  const { t, language } = useT();
  const [step, setStep] = useState<"read" | "quiz" | "results">("read");
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [earned, setEarned] = useState<{ stars: number; xp: number } | null>(null);
  const [startPage, setStartPage] = useState(() => LibraryProgress.get(book.id, book.rev)?.page ?? 0);
  const [readings, setReadings] = useState(0);
  const [sounds, setSounds] = useState(false);

  /* Time really spent reading: stops while the app is hidden. */
  const watch = useRef<Stopwatch>(startWatch(Date.now()));
  const [limit, setLimit] = useState(minutes);
  /** The "time is up" card, with the minutes read. */
  const [upAt, setUpAt] = useState<number | null>(null);
  const [leave, setLeave] = useState(0);
  /** A book with no questions, read to its end: the same card, with nothing left to keep reading. */
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    const seen = () => {
      watch.current = document.hidden ? stopWatch(watch.current, Date.now()) : runWatch(watch.current, Date.now());
    };
    document.addEventListener("visibilitychange", seen);
    return () => {
      document.removeEventListener("visibilitychange", seen);
      stop();
    };
  }, []);
  const timeUp = useCallback(() => {
    setSounds(false);
    setUpAt(minutesOf(readFor(watch.current, Date.now())));
  }, []);
  /** On with the book, and no more clock. */
  const keepReading = () => {
    setLimit(null);
    setUpAt(null);
  };
  const turned = () => {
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
    setReadings(readings + 1);
    go("read");
  };
  const silent = !calm.allowed || calm.sound === "off";
  const soundName = !calm.allowed ? t("world.reading.soundOff") : t(calm.sound === "off" ? "world.reading.quiet" : `world.reading.sounds.${calm.sound}`);
  const covered = upAt !== null || sounds;

  return (
    <div className="absolute inset-0 z-40 flex justify-center bg-surface md:bg-violet-950/25 md:p-4" data-testid="reading-session">
      <div className="relative flex min-h-0 w-full max-w-4xl flex-col overflow-hidden bg-surface md:rounded-[2rem] md:shadow-2xl"
        style={{ paddingTop: "env(safe-area-inset-top)", "--reader-safe-top": "0px", "--reader-height": "100%" } as React.CSSProperties}>
        <div className="flex min-h-12 shrink-0 items-center justify-between gap-2 px-3">
          <div className="flex items-center gap-1.5">
            <KodaFace avatar={avatar} size={32} />
            {step === "read" && limit !== null && <ReadingClock watch={watch} minutes={limit} onUp={timeUp} />}
          </div>
          <button type="button" aria-expanded={sounds} aria-label={t("world.reading.soundNow", { sound: soundName })} onClick={() => setSounds(!sounds)} className={CHIP}>
            {silent ? <VolumeX className="size-4" aria-hidden /> : <Music2 className="size-4" aria-hidden />}
            <span className="max-w-36 truncate">{soundName}</span>
          </button>
        </div>
        <div ref={view} inert={covered} data-koda-library className={`min-h-0 flex-1 px-2 sm:px-6 ${step === "read" ? "overflow-hidden pb-[max(0.5rem,env(safe-area-inset-bottom))]" : "overflow-y-auto pb-10"}`}>
          {step === "read" && (
            <BookReader key={readings} book={book} startPage={startPage} onPage={turned} hold={upAt !== null} leave={leave} onBack={onExit}
              onReady={() => {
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
            <Quiz book={book} onLeave={onExit}
              onFinish={(result) => {
                setOutcomes(result);
                setEarned(finishBook(book, result, onAwardXp));
                go("results");
              }} />
          )}
          {step === "results" && <Results book={book} outcomes={outcomes} earned={earned} onShelf={onExit} onAgain={readAgain} shelfLabel={t("world.reading.toRoom")} />}
        </div>
        {covered && (
          <div className="koda-world-light">
            {upAt !== null ? (
              <GlassPanel title={t("world.reading.readFor", { n: formatNumber(upAt, language) })} closeLabel={t(ended ? "world.reading.toRoom" : "world.reading.keepReading")} onClose={ended ? onExit : keepReading}>
                <div className="space-y-3">
                  <p className="pl-1 text-sm font-semibold text-slate-700">{t(ended ? "world.reading.finished" : "world.reading.saved")}</p>
                  {ended ? <GlassButton primary big wide onClick={onExit}>{t("world.reading.toRoom")}</GlassButton> : (
                    <div className="flex gap-2">
                      <GlassButton primary big className="flex-1" icon={<BookOpen />} onClick={keepReading}>{t("world.reading.keepReading")}</GlassButton>
                      <GlassButton big className="flex-1" onClick={() => { keepReading(); setLeave(leave + 1); }}>{t("world.reading.finish")}</GlassButton>
                    </div>
                  )}
                </div>
              </GlassPanel>
            ) : (
              <GlassPanel title={t("world.reading.chooseSound")} closeLabel={t("common.close")} onClose={() => setSounds(false)}><CalmSoundPanel calm={calm} /></GlassPanel>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
