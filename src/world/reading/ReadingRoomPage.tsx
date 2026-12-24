import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Armchair, BookOpen, ChevronRight, Ear, Egg, Leaf, Library, Music2, Sofa, Table2, Tent, TreeDeciduous, VolumeX, Wind, ZoomIn, ZoomOut } from "lucide-react";
import { useTodayContext } from "../../components/learn/useToday";
import { KodaFullBody } from "../../components/KodaFullBody";
import { UIAvatar, UIButton } from "../../components/ui";
import { useCalmSound } from "../../lib/calmSounds";
import { LIBRARY_FLOORS, NO_CATEGORY, standShelves, useLibraryDesign, type LibraryFloor, type ReadingPlace } from "../../lib/libraryDesign";
import { formatNumber, useT } from "../../lib/i18n";
import type { OnlinePresenceView } from "../../lib/presence/useOnlinePresence";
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
import { GlassDock } from "../../skills/kit/world3d/ui/GlassDock";
import { GlassFlashButton } from "../../skills/kit/world3d/ui/GlassFlashButton";
import { GlassOnlineChip } from "../../skills/kit/world3d/ui/GlassOnlineChip";
import { GlassPanel } from "../../skills/kit/world3d/ui/GlassPanel";
import { GlassSwitch } from "../../skills/kit/world3d/ui/GlassSwitch";
import { GLASS_NOTE, glassChip, glassTile } from "../../skills/kit/world3d/ui/glass";
import { usePresence } from "../../skills/kit/world3d/ui/usePresence";
import { useCityTime } from "../city/useCityTime";
import { FOCUS_CHOICES, type FocusMinutes } from "../focus";
import { CalmSoundPanel } from "../panels/CalmSoundPanel";
import { useOutfit } from "../useOutfit";
import { WorldScreen } from "../WorldScreen";
import { WorldLoading } from "../WorldLoading";
import { ReadingSession, type ReadingLeft } from "./ReadingSession";
import { REST_MINUTES, RestSession, type RestKind } from "./RestSession";
import { readingShelf } from "./readingBooks";
import { useLibraryFriends, type LibraryFriend } from "./libraryFriends";
import { cornersOf } from "./libraryPlan";
import { buildLibraryHall, type HallShelf, type LibraryHallHandle } from "./libraryHall";

type Panel = "friends" | "books" | "shelf" | "time" | "rest" | "sound";

const PLACE_ICONS: Record<ReadingPlace, typeof Armchair> = { table: Table2, tree: TreeDeciduous, window: Armchair, sofa: Sofa, cushions: Tent, pod: Egg };
/** A walk never keeps a child from the book for longer than this. */
const WALK_LIMIT_MS = 13_000;
/** Nor does Koda fetching it keep the next card waiting longer than this. */
const TAKE_LIMIT_MS = 3_500;

const LANGUAGES: readonly { id: Language; name: string }[] = [{ id: "km", name: "ខ្មែរ" }, { id: "en", name: "English" }];
const TIMES: readonly (FocusMinutes | null)[] = [...FOCUS_CHOICES, null];
const FIRST_TIME: FocusMinutes = 10;

/** A category as a card to tap: a peek at its real books, its own colour, how many, and an arrow. */
function ShelfCard({ shelf, count, onClick }: { shelf: { name: string; colour: string; books: readonly { id: string; picture: string }[] }; count: string; onClick(): void }) {
  const peek = shelf.books.slice(0, 2);
  return (
    <button type="button" onClick={onClick} className="koda-press flex h-full min-h-16 w-full items-center gap-2 rounded-2xl border-2 bg-white/90 p-1.5 text-left shadow-[0_4px_12px_rgba(30,27,75,0.18)] active:bg-white" style={{ borderColor: shelf.colour }}>
      <span aria-hidden className="flex shrink-0">
        {peek.map((b, i) => <span key={b.id} className={`relative block h-12 w-9 overflow-hidden rounded-md bg-violet-100 shadow ring-2 ring-white ${i ? "-ml-5 rotate-6" : "z-10"}`}><Picture name={b.picture} cover /></span>)}
        {!peek.length && <Library className="m-2 size-7" style={{ color: shelf.colour }} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 break-words text-[13px] font-black leading-tight text-ink">{shelf.name}</span>
        <span className="mt-0.5 flex items-center justify-between text-xs font-bold text-slate-600">{count}<ChevronRight aria-hidden className="size-4 shrink-0 text-violet-700" strokeWidth={3} /></span>
      </span>
    </button>
  );
}

/**
 * SC15-02 · The library: three floors with a bookcase for each category and others
 * reading. Two ways to a book: Read (the few best for this child), or a shelf.
 * Koda takes the book down, the child says where and how long, Koda carries it
 * there and it opens (ReadingSession). Rest → RestSession. Nothing pops up by
 * itself; it is a place to be calm.
 */
export function ReadingRoomPage({ learner, onBack, onAllBooks, onAwardXp, onBusyChange, online, onSpot }: {
  learner: string;
  onBack(): void;
  /** The full Library. */
  onAllBooks?(): void;
  /** Paid once when a book is finished with its questions, as in the Library. Never for time here. */
  onAwardXp?(amount: number): void;
  /** A book is open or a rest is on: like any lesson, it is finished before the daily limit closes the room. */
  onBusyChange?(busy: boolean): void;
  /** Approved buddies who share with this child: the ones in the library sit here too. */
  online?: OnlinePresenceView;
  /** Where this child sits, for those buddies to see; null: not sitting. */
  onSpot?(place: ReadingPlace | null): void;
}) {
  const { t, language } = useT();
  const avatar = useKodaAvatar();
  const outfit = useOutfit(learner, avatar);
  const calm = useCalmSound(learner);
  const room = useRef<LibraryHallHandle | null>(null);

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

  const friends = useLibraryFriends(online, t("world.city.friend"));
  useEffect(() => room.current?.setFriends(friends), [friends]);

  /** The child is looking at all three floors at once. */
  const [whole, setWhole] = useState(false);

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

  /* The bookcases: a category each, in the owner's order. */
  const saved = useLibraryDesign();
  const designKey = JSON.stringify([saved.look, saved.readers, saved.places]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const build = useMemo(() => buildLibraryHall(saved), [designKey]);
  const [place, setPlace] = useState<ReadingPlace | null>(null);
  const places = useMemo(() => cornersOf(saved), [saved]);
  /** The floor Koda is on, or on the way to. */
  const [floor, setFloor] = useState<LibraryFloor>(0);
  /** Where the child chose to sit; until then, somewhere on this floor. */
  const spot = (places.find((p) => p.id === place) ?? places.find((p) => p.floor === floor) ?? places[0]).id;
  /** Beside a buddy: their place is mine for the next book. */
  const sitWith = (friend: LibraryFriend) => {
    setPlace(friend.place);
    setOpen("books");
  };
  const [shelfId, setShelfId] = useState<string | null>(null);
  const cases = useMemo<(HallShelf & { all: typeof books })[]>(() => {
    const mine = shelf.filter((b) => b.language === lang);
    return standShelves(saved, mine.map((b) => b.category ?? NO_CATEGORY)).map(({ category, holds, ...stand }) => {
      const its = mine.filter((b) => holds.includes(b.category ?? NO_CATEGORY));
      const all = readingShelf(its, lang, today, its.length);
      return { ...stand, id: category ?? "…", name: category ?? t("world.reading.moreShelves"), all, books: all.map(({ book: b }) => ({ id: b.id, title: b.title, picture: b.picture })) };
    });
  }, [shelf, lang, today, read, saved, t]);
  /* Only what is drawn: finishing a book must not put every cover out again. */
  const casesKey = JSON.stringify(cases.map((c) => [c.id, c.name, c.colour, c.floor, c.spot, c.books.slice(0, 8)]));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => room.current?.setShelves(cases), [casesKey]);
  const onFloor = cases.filter((c) => c.floor === floor);
  const atShelf = cases.find((c) => c.id === shelfId);
  const visit = (id: string | null) => {
    setShelfId(id);
    setOpen(id ? "shelf" : null);
    const its = cases.find((c) => c.id === id);
    if (its) setFloor(its.floor);
    room.current?.visit(id);
  };

  const goFloor = (to: LibraryFloor | "stairs" | "lift") => {
    setShelfId(null);
    setOpen(null);
    setFloor(room.current?.goFloor(to) ?? (typeof to === "number" ? to : floor));
  };

  /** Koda on the way to the seat: the book opens when they sit, or at once when the child says so. */
  const [going, setGoing] = useState(false);
  const picked = useRef<Promise<void>>(Promise.resolve());
  const choose = (id: string) => {
    setBookId(id);
    const its = cases.find((c) => c.books.some((b) => b.id === id));
    if (its) setFloor(its.floor);
    if (!room.current) return setOpen("time");
    /* The child sees the book come off the shelf, then the card. */
    setOpen(null);
    setTaking(id);
    picked.current = room.current.take(id);
  };
  const [taking, setTaking] = useState<string | null>(null);
  useEffect(() => {
    if (!taking) return;
    let live = true;
    const next = () => {
      if (!live) return;
      setTaking(null);
      setOpen("time");
    };
    void picked.current.then(next, next);
    const limit = window.setTimeout(next, TAKE_LIMIT_MS);
    return () => {
      live = false;
      window.clearTimeout(limit);
    };
  }, [taking]);
  const change = () => {
    setTaking(null);
    if (shelfId) visit(shelfId);
    else setOpen("books");
  };
  const openBook = useCallback(() => {
    setGoing(false);
    setReading(true);
  }, []);
  /** The book closed part-way: it waits in Koda's paws. */
  const [closed, setClosed] = useState<ReadingLeft | null>(null);
  const [left, setLeft] = useState<ReadingLeft | null>(null);
  /* Buddies see me in my seat while I read, and looking around otherwise. */
  const sitting = going || reading || closed !== null ? spot : null;
  useEffect(() => {
    onSpot?.(sitting);
    return () => { onSpot?.(null); };
  }, [sitting, onSpot]);
  const closeBook = (part?: ReadingLeft) => {
    setReading(false);
    setShelfId(null);
    setClosed(part ?? null);
  };
  const keepReading = () => {
    setLeft(closed);
    setClosed(null);
    void room.current?.sitAt(spot);
    setReading(true);
  };
  const putAway = () => {
    setClosed(null);
    const its = cases.find((c) => c.books.some((b) => b.id === bookId));
    if (its) setFloor(its.floor);
    void room.current?.returnBook();
  };
  useEffect(() => room.current?.readAlong(reading), [reading]);
  const start = () => {
    setOpen(null);
    setLeft(null);
    if (!room.current) return openBook();
    setFloor(places.find((p) => p.id === spot)!.floor);
    setGoing(true);
  };
  useEffect(() => {
    if (!going) return;
    let live = true;
    const open = () => live && openBook();
    void picked.current.then(() => (live ? room.current?.sitAt(spot) : undefined)).then(open, open);
    const limit = window.setTimeout(open, WALK_LIMIT_MS);
    return () => {
      live = false;
      window.clearTimeout(limit);
    };
  }, [going, spot, openBook]);

  const busy = reading || going || rest !== null;
  const tell = useRef(onBusyChange);
  tell.current = onBusyChange;
  useEffect(() => tell.current?.(busy), [busy]);
  useEffect(() => () => tell.current?.(false), []);

  const back = () => {
    if (closed) return putAway();
    if (going) return setGoing(false);
    if (taking || open === "time") return change();
    if (open) return visit(null);
    if (rest) return setRest(null);
    onBack();
  };
  const n = (value: number) => formatNumber(value, language);
  const silent = !calm.allowed || calm.sound === "off";
  const soundName = t(calm.sound === "off" ? "world.reading.quiet" : `world.reading.sounds.${calm.sound}`);

  const bookTiles = (list: typeof books) => (
    <ul className="grid grid-cols-3 gap-2">
      {list.map(({ book: b, state }) => (
        <li key={b.id} className="min-w-0">
          <button type="button" onClick={() => choose(b.id)}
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
  );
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
          {bookTiles(books)}
          {onAllBooks && <GlassButton wide icon={<Library />} onClick={onAllBooks}>{t("world.reading.allBooks")}</GlassButton>}
        </div>
      ),
    },
    shelf: {
      title: atShelf?.name ?? t("world.reading.whichBook"),
      body: () => <div className="max-h-[38svh] overflow-y-auto overscroll-contain [scrollbar-width:none]">{bookTiles(atShelf?.all ?? [])}</div>,
    },
    time: {
      title: t("world.reading.howLong"),
      body: () => (
        <div className="space-y-3">
          {book && (
            <div className="flex items-center gap-3">
              <span className="relative block size-14 shrink-0 overflow-hidden rounded-2xl bg-violet-100"><Picture name={book.picture} cover /></span>
              <p lang={book.language} className="min-w-0 flex-1 text-base font-black leading-snug text-ink">{book.title}</p>
              <GlassButton quiet onClick={back}>{t("world.reading.change")}</GlassButton>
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
          {places.length > 1 && (
            <div role="group" aria-label={t("world.reading.where")} className="space-y-1.5">
              <p className="pl-1 text-sm font-black text-ink">{t("world.reading.where")}</p>
              <div className="-mx-1 flex snap-x gap-2 overflow-x-auto p-1 [scrollbar-width:none]">
                {[...places].sort((a, b) => Number(b.floor === floor) - Number(a.floor === floor)).map(({ id: p }) => {
                  const Icon = PLACE_ICONS[p];
                  return (
                    <button key={p} type="button" aria-pressed={spot === p} onClick={() => setPlace(p)} className={`${glassTile(spot === p)} flex min-h-[4.25rem] w-[5.6rem] shrink-0 snap-start flex-col items-center justify-center gap-1 px-1 py-1.5 text-center`}>
                      <Icon className="size-6 text-violet-700" aria-hidden />
                      <span className="text-xs font-bold leading-tight text-ink">{t(`world.reading.places.${p}`)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <GlassButton primary big wide icon={<BookOpen />} disabled={!book} onClick={start}>{t("world.reading.start")}</GlassButton>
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
    friends: {
      title: t("world.reading.friendsHere"),
      body: () => (
        <ul className="space-y-2">
          {friends.map((f) => {
            const its = places.find((p) => p.id === f.place);
            return (
              <li key={f.id} className={`${GLASS_NOTE} flex items-center gap-3`}>
                <UIAvatar name={f.name} seed={f.seed} size="sm" decorative />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-black text-ink">{f.name}</p>
                  <p className="text-xs font-semibold text-slate-700">{its ? `${t(`world.reading.places.${its.id}`)} · ${t(`world.reading.floors.${its.floor}`)}` : t("world.reading.choosing")}</p>
                </div>
                {its && <GlassButton primary aria-label={t("world.reading.sitWith", { name: f.name })} onClick={() => sitWith(f)}>{t("world.reading.sitTogether")}</GlassButton>}
              </li>
            );
          })}
          {!friends.length && <li className={GLASS_NOTE}>{t("world.reading.friendsLeft")}</li>}
        </ul>
      ),
    },
    sound: { title: t("world.reading.chooseSound"), body: () => <CalmSoundPanel calm={calm} /> },
  };
  const panel = shown.mounted && panels[shown.mounted];
  /** Tapping the hall itself: a shelf, a book on it, or a place to sit (chosen for the next book). */
  const onPick = (id: string) => {
    if (reading || going || rest || closed || taking || open === "time") return;
    if (id.startsWith("shelf:")) return visit(id.slice(6));
    if (id.startsWith("friend:")) return setOpen("friends");
    if (id === "stairs" || id === "lift") return goFloor(id);
    if (id.startsWith("place:")) {
      setPlace(id.slice(6) as ReadingPlace);
      if (!open) setOpen("books");
      return;
    }
    if (!id.startsWith("book:")) return;
    const its = cases.find((c) => c.books.some((b) => b.id === id.slice(5)));
    if (!its) return;
    /* From the hall a tap goes to the shelf first; there, it takes the book. */
    if (its.id === shelfId) choose(id.slice(5));
    else visit(its.id);
  };

  return (
    <WorldScreen title={t("world.reading.title")} hideTitle onBack={reading ? undefined : back} backLabel={t("world.home.back")} tint="#d9cdfb" testId="reading-room"
      lead={friends.length > 0 && !reading && (
        <span className="pointer-events-auto"><GlassOnlineChip testId="library-friends" text={t("world.reading.friendsCount", { count: formatNumber(friends.length, language) })} label={t("world.reading.friendsHere")}
          expanded={open === "friends"} onClick={() => !going && !taking && !rest && !closed && setOpen(open === "friends" ? null : "friends")} /></span>
      )}
      action={!reading && (
        <UIButton variant="secondary" size="sm" icon={silent ? <VolumeX aria-hidden /> : <Music2 aria-hidden />}
          aria-label={t("world.reading.soundNow", { sound: calm.allowed ? soundName : t("world.reading.soundIsOff") })}
          aria-expanded={open === "sound"} onClick={() => setOpen(open === "sound" ? null : "sound")} className="koda-glass rounded-full">
          <span className="max-w-32 truncate">{calm.allowed ? soundName : t("world.reading.soundOff")}</span>
        </UIButton>
      )}>
      {() => (
        <>
          <div className={`min-h-0 flex-1 [&>*]:h-full ${reading ? "koda-hall-scene" : ""}`}>
            <World3D key={designKey} build={build} quiet={reading} label={t("world.reading.title")} outfit={outfit} onPick={onPick}
              loading={<WorldLoading />} fallback={<div className="grid h-full place-items-center bg-gradient-to-b from-violet-200 to-violet-100 pb-36 pt-16"><div className="h-full max-h-80 w-40"><KodaFullBody avatar={avatar} outfit={outfit} /></div></div>}
              onReady={(handle) => {
                room.current = handle;
                setWhole(false);
                handle.onWhole = setWhole;
                handle.holdPhase(phaseNow.current);
                handle.setRaining(raining);
                handle.setShelves(cases);
                handle.setFriends(friends);
                handle.makeRoom(lower);
                handle.setRest(breath.current);
                handle.readAlong(reading);
              }} />
          </div>
          {closed && !reading && !shown.mounted && (
            <div data-world-hud className="koda-thought absolute inset-x-3 z-10 mx-auto flex max-w-md gap-2" style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
              <GlassButton primary big className="flex-[2]" icon={<BookOpen />} onClick={keepReading}>{t("world.reading.keepReading")}</GlassButton>
              <GlassButton big className="flex-1 whitespace-nowrap" onClick={putAway}>{t("world.reading.putAway")}</GlassButton>
            </div>
          )}
          {!shown.mounted && !reading && !going && !taking && !closed && !rest && (
            <GlassDock label={t("world.reading.shelves")}
              fold={{ id: "library", icon: <Library className="size-7" />, openLabel: t("world.house.showMenu"), foldLabel: t("world.house.hideMenu") }}
              above={<GlassFlashButton icon={whole ? <ZoomIn /> : <ZoomOut />} label={t(whole ? "world.reading.toKoda" : "world.reading.seeAll")} onClick={() => room.current?.seeAll(!whole)} />}>
              <div className="space-y-2.5">
                <div className="flex min-h-11 items-center pr-13">
                  <GlassSwitch label={t("world.reading.floor")} value={floor} onPick={goFloor} items={LIBRARY_FLOORS.map((id) => ({ id, label: t(`world.reading.floors.${id}`) }))} />
                </div>
                {onFloor.length > 0 && (
                  <section aria-labelledby="library-pick-shelf">
                    <h2 id="library-pick-shelf" className="mb-1.5 pl-1 text-sm font-black text-ink">{t("world.reading.pickShelf")}</h2>
                    <ul className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
                      {onFloor.map((c) => <li key={c.id} className="min-w-[10.5rem] flex-1 snap-start"><ShelfCard shelf={c} count={t("library.books", { count: c.all.length })} onClick={() => visit(c.id)} /></li>)}
                    </ul>
                  </section>
                )}
                <div className="flex gap-2">
                  <GlassButton primary big className="flex-[2]" icon={<BookOpen />} onClick={() => setOpen("books")}>{t("library.read")}</GlassButton>
                  <GlassButton big className="flex-1" icon={<Leaf />} onClick={() => setOpen("rest")}>{t("world.reading.rest")}</GlassButton>
                </div>
              </div>
            </GlassDock>
          )}
          {going && (
            <div data-world-hud className="koda-thought absolute inset-x-3 z-10 mx-auto max-w-md" style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
              <GlassButton primary big wide icon={<BookOpen />} onClick={openBook}>{t("world.reading.openNow")}</GlassButton>
            </div>
          )}
          {reading && book && <ReadingSession key={book.id} book={book} minutes={left ? left.minutes : minutes} before={left?.read} calm={calm} onAwardXp={onAwardXp} onTurn={(back) => room.current?.turnPage(back)} onExit={closeBook} />}
          {rest && <RestSession key={rest} kind={rest} calm={calm} covered={shown.mounted !== null} onBreath={onBreath}
            onSound={() => setOpen("sound")} onRead={() => { setRest(null); setOpen("books"); }} onExit={() => setRest(null)} />}
          {panel && !reading && <GlassPanel key={shown.mounted} title={panel.title} closeLabel={t("common.close")} leaving={shown.leaving} onClose={() => visit(null)}>{panel.body()}</GlassPanel>}
        </>
      )}
    </WorldScreen>
  );
}
