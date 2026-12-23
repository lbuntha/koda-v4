import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { BookOpen, Ear, Leaf, Library, Music2, VolumeX, Wind } from "lucide-react";
import { useTodayContext } from "../../components/learn/useToday";
import { KodaFullBody } from "../../components/KodaFullBody";
import { UIButton } from "../../components/ui";
import { useCalmSound } from "../../lib/calmSounds";
import { formatNumber, useT } from "../../lib/i18n";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import { useShelf } from "../../library/bookStore";
import type { Language } from "../../library/data/passage";
import { LANG_KEY, readLang } from "../../library/lang";
import { Picture } from "../../library/Picture";
import { LibraryProgress } from "../../library/progress";
import { minutesToRead } from "../../library/session";
import { World3D } from "../../skills/kit/world3d/World3D";
import { useDayPhase } from "../../skills/kit/world3d/time/useDayPhase";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GlassPanel } from "../../skills/kit/world3d/ui/GlassPanel";
import { GLASS_NOTE, glassChip, glassTile } from "../../skills/kit/world3d/ui/glass";
import { usePresence } from "../../skills/kit/world3d/ui/usePresence";
import { useCityTime } from "../city/useCityTime";
import { FOCUS_CHOICES, type FocusMinutes } from "../focus";
import { CalmSoundPanel } from "../panels/CalmSoundPanel";
import { useOutfit } from "../useOutfit";
import { WorldScreen } from "../WorldScreen";
import { ReadingSession } from "./ReadingSession";
import { REST_MINUTES, RestSession, type RestKind } from "./RestSession";
import { readingShelf } from "./readingBooks";
import { buildReadingRoom, type ReadingRoomHandle } from "./readingRoom";

type Panel = "books" | "time" | "rest" | "sound";

const LANGUAGES: readonly { id: Language; name: string }[] = [{ id: "km", name: "ខ្មែរ" }, { id: "en", name: "English" }];
const TIMES: readonly (FocusMinutes | null)[] = [...FOCUS_CHOICES, null];
const FIRST_TIME: FocusMinutes = 10;

/**
 * SC15-02 · The Reading Room's screen: Koda reading by the window, two choices
 * (Read, Rest) and the sound. Read → which book → how long → the book itself
 * (ReadingSession). Rest → RestSession. Nothing pops up by itself here; it is a place to be calm.
 */
export function ReadingRoomPage({ learner, onBack, onAllBooks, onAwardXp, onBusyChange }: {
  learner: string;
  onBack(): void;
  /** The full Library. */
  onAllBooks?(): void;
  /** Paid once when a book is finished with its questions, as in the Library. Never for time here. */
  onAwardXp?(amount: number): void;
  /** A book is open or a rest is on: like any lesson, it is finished before the daily limit closes the room. */
  onBusyChange?(busy: boolean): void;
}) {
  const { t, language } = useT();
  const avatar = useKodaAvatar();
  const outfit = useOutfit(learner, avatar);
  const calm = useCalmSound(learner);
  const room = useRef<ReadingRoomHandle | null>(null);

  /* The same clock and admin hours as the City. */
  const { rules } = useCityTime();
  const phase = useDayPhase(rules);
  const phaseNow = useRef(phase);
  phaseNow.current = phase;
  useEffect(() => room.current?.holdPhase(phase), [phase]);

  /* The window shows the weather the child hears. */
  const raining = calm.sound === "rain";
  useEffect(() => room.current?.setRaining(raining), [raining]);

  const [open, setOpen] = useState<Panel | null>(null);
  const shown = usePresence(open);
  const [rest, setRest] = useState<RestKind | null>(null);
  const lower = open !== null || rest !== null;
  useEffect(() => room.current?.makeRoom(lower), [lower]);
  /* Kept too, for a scene that is still loading when the rest begins. */
  const breath = useRef<(() => number) | null>(null);
  const onBreath = useCallback((fullness: (() => number) | null) => {
    breath.current = fullness;
    room.current?.setRest(fullness);
  }, []);

  const shelf = useShelf();
  const today = useTodayContext();
  const read = useSyncExternalStore(LibraryProgress.subscribe, LibraryProgress.version, LibraryProgress.version);
  const [lang, setLangState] = useState<Language>(readLang);
  const setLang = (next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      /* a remembered language is a convenience */
    }
  };
  const books = useMemo(() => readingShelf(shelf, lang, today), [shelf, lang, today, read]);
  const languages = LANGUAGES.filter(({ id }) => id === lang || shelf.some((b) => b.language === id));
  const [bookId, setBookId] = useState<string | null>(null);
  const book = shelf.find((b) => b.id === bookId) ?? null;
  const [minutes, setMinutes] = useState<FocusMinutes | null>(FIRST_TIME);
  const [reading, setReading] = useState(false);

  const busy = reading || rest !== null;
  const tell = useRef(onBusyChange);
  tell.current = onBusyChange;
  useEffect(() => tell.current?.(busy), [busy]);
  useEffect(() => () => tell.current?.(false), []);

  const back = () => (open === "time" ? setOpen("books") : open ? setOpen(null) : rest ? setRest(null) : onBack());
  const n = (value: number) => formatNumber(value, language);
  const silent = !calm.allowed || calm.sound === "off";
  const soundName = t(calm.sound === "off" ? "world.reading.quiet" : `world.reading.sounds.${calm.sound}`);

  const panels: Record<Panel, { title: string; body: () => React.ReactNode }> = {
    books: {
      title: t("world.reading.whichBook"),
      body: () => (
        <div className="space-y-3">
          {languages.length > 1 && (
            <div className="flex gap-1.5">
              {languages.map(({ id, name }) => (
                <button key={id} type="button" lang={id} aria-pressed={lang === id} onClick={() => setLang(id)} className={glassChip(lang === id)}>{name}</button>
              ))}
            </div>
          )}
          {books.length === 0 && <p className={GLASS_NOTE}>{t("world.reading.noBooks")}</p>}
          <ul className="grid grid-cols-3 gap-2">
            {books.map(({ book: b, state }) => (
              <li key={b.id} className="min-w-0">
                <button type="button" onClick={() => { setBookId(b.id); setOpen("time"); }}
                  className={`${glassTile(state === "reading")} flex h-full w-full flex-col overflow-hidden text-left`}>
                  <span className="relative block aspect-square w-full overflow-hidden bg-gradient-to-br from-slate-50 to-violet-100"><Picture name={b.picture} cover /></span>
                  <span className="block px-2 pb-2 pt-1.5">
                    <span lang={b.language} className="line-clamp-2 text-[13px] font-black leading-snug text-ink">{b.title}</span>
                    <span className={`mt-0.5 block text-xs font-bold ${state === "reading" ? "text-violet-800" : "text-slate-600"}`}>
                      {state === "reading" ? t("library.keepReading") : state === "done" ? t("world.reading.again") : t("world.reading.minutes", { n: n(minutesToRead(b)) })}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {onAllBooks && <GlassButton wide icon={<Library />} onClick={onAllBooks}>{t("world.reading.allBooks")}</GlassButton>}
        </div>
      ),
    },
    time: {
      title: t("world.reading.howLong"),
      body: () => (
        <div className="space-y-3">
          {book && (
            <div className="flex items-center gap-3">
              <span className="relative block size-14 shrink-0 overflow-hidden rounded-2xl bg-violet-100"><Picture name={book.picture} cover /></span>
              <p lang={book.language} className="min-w-0 flex-1 text-base font-black leading-snug text-ink">{book.title}</p>
              <GlassButton quiet onClick={() => setOpen("books")}>{t("world.reading.change")}</GlassButton>
            </div>
          )}
          <div className="grid grid-cols-4 gap-2">
            {TIMES.map((m) => (
              <button key={m ?? "none"} type="button" aria-pressed={minutes === m} onClick={() => setMinutes(m)}
                className={`${glassTile(minutes === m)} flex min-h-16 flex-col items-center justify-center px-1 text-center`}>
                {m === null ? <span className="text-[13px] font-black leading-tight text-ink">{t("world.reading.noTimer")}</span> : (
                  <><span className="text-xl font-black text-ink">{n(m)}</span><span className="text-xs font-bold text-slate-700">{t("world.reading.min")}</span></>
                )}
              </button>
            ))}
          </div>
          <GlassButton primary big wide icon={<BookOpen />} disabled={!book} onClick={() => { setOpen(null); setReading(true); }}>{t("world.reading.start")}</GlassButton>
        </div>
      ),
    },
    rest: {
      title: t("world.reading.restTitle"),
      body: () => (
        <div className="grid grid-cols-2 gap-2">
          {([["breathe", Wind], ["listen", Ear]] as const).map(([kind, Icon]) => (
            <button key={kind} type="button" onClick={() => { setOpen(null); setRest(kind); }} className={`${glassTile()} flex min-h-28 flex-col items-center justify-center gap-1 p-3 text-center`}>
              <Icon className="size-7 text-violet-700" aria-hidden />
              <span className="text-sm font-black leading-tight text-ink">{t(`world.reading.${kind}`)}</span>
              <span className="text-xs font-bold text-slate-700">{t("world.reading.minutes", { n: n(REST_MINUTES[kind]) })}</span>
            </button>
          ))}
        </div>
      ),
    },
    sound: { title: t("world.reading.chooseSound"), body: () => <CalmSoundPanel calm={calm} /> },
  };
  const panel = shown.mounted && panels[shown.mounted];

  return (
    <WorldScreen title={t("world.reading.title")} hideTitle onBack={back} backLabel={t("world.home.back")} tint="#d9cdfb" testId="reading-room"
      action={
        <UIButton variant="secondary" size="sm" icon={silent ? <VolumeX aria-hidden /> : <Music2 aria-hidden />}
          aria-label={t("world.reading.soundNow", { sound: calm.allowed ? soundName : t("world.reading.soundIsOff") })}
          aria-expanded={open === "sound"} onClick={() => setOpen(open === "sound" ? null : "sound")} className="koda-glass rounded-full">
          <span className="max-w-32 truncate">{calm.allowed ? soundName : t("world.reading.soundOff")}</span>
        </UIButton>
      }>
      {() => (
        <>
          <div className="min-h-0 flex-1 [&>*]:h-full">
            <World3D build={buildReadingRoom} paused={reading} label={t("world.reading.title")} outfit={outfit}
              fallback={<div className="grid h-full place-items-center bg-gradient-to-b from-violet-200 to-violet-100 pb-36 pt-16"><div className="h-full max-h-80 w-40"><KodaFullBody avatar={avatar} outfit={outfit} /></div></div>}
              onReady={(handle) => {
                room.current = handle;
                handle.holdPhase(phaseNow.current);
                handle.setRaining(raining);
                handle.makeRoom(lower);
                handle.setRest(breath.current);
              }} />
          </div>
          {!shown.mounted && !reading && !rest && (
            <div data-world-hud className="koda-thought absolute inset-x-3 z-10 mx-auto max-w-md space-y-2" style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
              {!calm.allowed && calm.sound !== "off" && (
                <div className="flex justify-center"><GlassButton icon={<Music2 />} onClick={calm.turnOn}>{t("world.reading.turnOn")}</GlassButton></div>
              )}
              <div className="flex gap-2">
                <GlassButton primary big className="flex-[2]" icon={<BookOpen />} onClick={() => setOpen("books")}>{t("library.read")}</GlassButton>
                <GlassButton big className="flex-1" icon={<Leaf />} onClick={() => setOpen("rest")}>{t("world.reading.rest")}</GlassButton>
              </div>
            </div>
          )}
          {reading && book && <ReadingSession key={book.id} book={book} minutes={minutes} avatar={avatar} calm={calm} onAwardXp={onAwardXp} onExit={() => setReading(false)} />}
          {rest && <RestSession key={rest} kind={rest} calm={calm} covered={shown.mounted !== null} onBreath={onBreath}
            onSound={() => setOpen("sound")} onRead={() => { setRest(null); setOpen("books"); }} onExit={() => setRest(null)} />}
          {panel && !reading && <GlassPanel key={shown.mounted} title={panel.title} closeLabel={t("common.close")} leaving={shown.leaving} onClose={() => setOpen(null)}>{panel.body()}</GlassPanel>}
        </>
      )}
    </WorldScreen>
  );
}
