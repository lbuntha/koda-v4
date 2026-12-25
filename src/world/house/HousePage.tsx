import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ComponentProps } from "react";
import type { CityPlaceId } from "../city/places";
import { BedDouble, BookOpen, DoorClosed, DoorOpen, Hammer, House, Lamp, LampDesk, LayoutList, NotebookPen, Paintbrush, Sparkles } from "lucide-react";
import { KodaFullBody } from "../../components/KodaFullBody";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import { GlassTopButton } from "../../skills/kit/world3d/ui/GlassTopButton";
import { formatNumber, useT } from "../../lib/i18n";
import { CoinLedger, useCoinBalance } from "../../lib/coinLedger";
import { ShopAPI, buyItem, ownedFurniture, useShop } from "../../lib/shop";
import { HOUSE_ROOM_IDS, builtRooms, houseItemId, missingFor, type HouseRoomId } from "../../lib/houseParts";
import type { HouseAct, HouseGuest } from "../../lib/presence/houseVisits";
import { onlineCount } from "../../lib/presence/useOnlinePresence";
import { useLessonCounts } from "../../components/learn/useLessonCounts";
import { OnlineFriends } from "../../components/friends/OnlineFriends";
import { playSound } from "../../utils/audio";
import { OutdoorView, useOutdoors } from "../town/Outdoors";
import { GlassBubble } from "../../skills/kit/world3d/ui/GlassBubble";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GlassChips } from "../../skills/kit/world3d/ui/GlassChips";
import { GlassCoins } from "../../skills/kit/world3d/ui/GlassCoins";
import { GlassDock } from "../../skills/kit/world3d/ui/GlassDock";
import { ZoomButtons } from "../../skills/kit/world3d/ui/GlassMenu";
import { GlassOnlineChip } from "../../skills/kit/world3d/ui/GlassOnlineChip";
import { GlassStatusRow } from "../../skills/kit/world3d/ui/GlassStatusRow";
import { GlassPanel } from "../../skills/kit/world3d/ui/GlassPanel";
import { GlassProgress } from "../../skills/kit/world3d/ui/GlassProgress";
import { GlassSwatches } from "../../skills/kit/world3d/ui/GlassSwatches";
import { GlassTiles } from "../../skills/kit/world3d/ui/GlassTiles";
import { GLASS_TEXT } from "../../skills/kit/world3d/ui/glass";
import { useFolded } from "../../skills/kit/world3d/ui/useFolded";
import { usePresence } from "../../skills/kit/world3d/ui/usePresence";
import { useDayPhase } from "../../skills/kit/world3d/time/useDayPhase";
import { CityMap } from "../city/CityMap";
import { useCityTime } from "../city/useCityTime";
import type { KodaHomePage } from "../home/KodaHomePage";
import { PlanPanel } from "../panels";
import { WorldPlanProvider, useWorldPlanSummary } from "../panels/PlanPanel";
import { useOutfit } from "../useOutfit";
import { useDoorSound } from "../useDoorSound";
import { useSlowAsk } from "../useSlowAsk";
import { MapButton } from "../MapButton";
import { WorldScreen } from "../WorldScreen";
import { WorldLoading } from "../WorldLoading";
import { GuestsHere } from "./HouseGuests";
import { WALKED } from "./streetRoutes";
import { HouseIcon, RoomIcon } from "./HouseIcon";
import { LessonBoard } from "./LessonBoard";
import type { HouseSign } from "./houseSign";
import { buildHouse, type HouseHandle, type HouseView } from "./houseScene";
import { useHouseStyle } from "./houseState";
import { HOUSE_LOOK_IDS, PAINTS, PAINT_IDS, type PaintId } from "./looks";
import { houseRank, roomById } from "./rooms";

type Mode = "home" | "build" | "look" | "paint" | "room";

/** The panels that are not the day's plan. */
const PANEL_TITLE: Readonly<Record<string, string>> = { online: "friends.onlineFriends.title", lessons: "world.house.sign.title" };

/** The one big button: today's lessons, and how far they have got. */
function PlanButton({ onClick }: { onClick(): void }) {
  const { t, language } = useT();
  const plan = useWorldPlanSummary();
  return (
    <GlassButton primary big wide icon={<BookOpen />} onClick={onClick}>
      {t("world.home.plan")}{plan ? ` · ${formatNumber(plan.done, language)}/${formatNumber(plan.total, language)}` : ""}
    </GlassButton>
  );
}

/**
 * My house: the child's own house from the street. It starts as one bedroom and
 * grows a room at a time, paid with coins from lessons. Tap a room and the front
 * swings open; the bedroom opens as the whole room (KodaHome). Colours and
 * styles are free: only rooms cost coins, and the server sells those.
 */
export function HousePage({ learner, status, panels, appPlaces, onPlace, onBack, onPlainView, onOutside, onPlanStep, onOpenPlan, onRead, completedLevels, pauseSuggestions, online, notice, onVisit, onBedroom, onRoom, errand, guests = [], onAct, onBye }: ComponentProps<typeof KodaHomePage> & {
  /** Koda has just come out of the bedroom to go somewhere: walk there. */
  errand?: { to?: CityPlaceId };
  /** The room Koda is in now, for friends who visit. */
  onRoom?(room: HouseRoomId | null): void;
  guests?: readonly HouseGuest[];
  onAct?(kind: HouseAct["kind"]): void;
  onBye?(friend: string): void;
  /** `walkedIn`: Koda went in by the front door, so it comes into the bedroom through the door too. */
  onBedroom(walkedIn: boolean): void;
}) {
  const { t, language } = useT();
  const num = (n: number) => formatNumber(n, language);
  const avatar = useKodaAvatar();
  const outfit = useOutfit(learner, avatar);
  const balance = useCoinBalance(learner);
  useShop();
  const owned = useSyncExternalStore(CoinLedger.subscribe, () => [...CoinLedger.ownedIds(learner)].sort().join("|"), () => "");
  const built = useMemo(() => builtRooms(new Set(owned.split("|"))), [owned]);
  const furniture = useMemo(() => new Set(ownedFurniture(learner)), [learner, owned]); // eslint-disable-line react-hooks/exhaustive-deps
  const [style, change] = useHouseStyle(learner);
  const phase = useDayPhase(useCityTime().rules);
  const roomName = (id: HouseRoomId) => t(`world.house.room.${id}`);
  const lessons = useLessonCounts(completedLevels);
  /** The child folded the lesson board away: a small plate with the number stands there. */
  const [boardFolded, foldBoard] = useFolded("lesson-board");
  const total = HOUSE_ROOM_IDS.length;

  const sign = useMemo<HouseSign>(() => {
    if (!lessons.total) return { lines: [t("world.house.title"), `${num(built.length)}/${num(total)}`, t("world.house.sign.rooms")] };
    const words = t("world.house.sign.lessons", { count: lessons.total });
    return {
      lines: [t("world.house.sign.top"), num(lessons.total), words],
      ...(lessons.subjects.length ? { lessons: { title: `${num(lessons.total)} ${words}`, subjects: lessons.subjects.map(({ tile, count }) => ({ picture: tile.customPicture ?? tile.art, count: num(count) })) } } : {}),
      ...(boardFolded ? { folded: num(lessons.total) } : {}),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessons, built, boardFolded, language]);
  const view = useMemo<HouseView>(() => ({ built, style, have: furniture, sign }), [built, style, furniture, sign]);

  const house = useRef<HouseHandle | null>(null);
  /** One world with Koda City: nothing to fade in. */
  const shared = Boolean(useOutdoors());
  const cover = useRef(0.32);
  const now = useRef({ view, phase, avatar });
  now.current = { view, phase, avatar };
  const build = useMemo<ReturnType<typeof buildHouse>>(() => (ctx) => buildHouse(now.current.view, { cover: cover.current, phase: now.current.phase, room: null, avatar: now.current.avatar })(ctx), []);

  const [mode, setMode] = useState<Mode>("home");
  const [opened, setOpened] = useState(false);
  const [room, setRoom] = useState<HouseRoomId | null>(null);
  const [pick, setPick] = useState<HouseRoomId | null>(null);
  const [target, setTarget] = useState<HouseRoomId | "out">("out");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [won, setWon] = useState<HouseRoomId | null>(null);
  const [panel, setPanel] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  /** How much of the stage the card covers: the zoom buttons stand on top of it. */
  const [covered, setCovered] = useState(0);
  const shownPanel = usePresence(panel);
  const shownAsk = usePresence(asking);
  const doorSound = useDoorSound(learner);
  const slow = useSlowAsk(Boolean(onPlainView));

  const grown = useRef<HouseRoomId | undefined>(undefined);
  useEffect(() => {
    house.current?.show(view, grown.current);
    grown.current = undefined;
  }, [view]);
  useEffect(() => house.current?.setPhase(phase), [phase]);
  /* Friends at the door or inside, as the server says. */
  const visitors = useMemo(() => guests.map((g) => ({ id: g.id, appearance: g.appearance, at: g.state === "in" ? g.room ?? ("garden" as const) : ("door" as const), act: g.act })), [guests]);
  const shownVisitors = useRef(visitors);
  shownVisitors.current = visitors;
  useEffect(() => house.current?.setVisitors(visitors), [visitors]);
  const inside = guests.filter((g) => g.state === "in");
  const onlineNow = online ? onlineCount(online.friends) : 0;

  /* The next room to build: the first one not standing whose lower room stands. */
  const next = HOUSE_ROOM_IDS.find((id) => !built.includes(id) && !missingFor(id, built)) ?? null;
  const priceOf = (id: HouseRoomId) => ShopAPI.item(houseItemId(id))?.price ?? 0;

  const toMode = (m: Mode) => {
    setNote(null);
    setWon(null);
    setMode(m);
  };
  const goHome = () => {
    toMode("home");
    setRoom(null);
    house.current?.visit(null);
  };
  /** Koda goes in by the front door, then the bedroom opens. A second tap does not wait for the walk. */
  const goingIn = useRef(false);
  const toBedroom = () => {
    if (!house.current || opened || goingIn.current) return onBedroom(false);
    goingIn.current = true;
    void house.current.goIn().then((inside) => {
      goingIn.current = false;
      if (inside && here.current) onBedroom(true);
    });
  };
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);
  const openRoom = (id: HouseRoomId) => {
    if (id === "bedroom") return toBedroom();
    toMode("room");
    setOpened(true);
    setRoom(id);
    house.current?.visit(id);
  };
  const toggleFront = () => {
    house.current?.openFront(!opened);
    setOpened(!opened);
  };
  const startBuild = () => {
    goHome();
    setPick(next);
    toMode("build");
  };
  /** Folded: it opens again. Before the first lesson it has no list, only rooms to build. */
  const tapBoard = () => {
    if (!lessons.total) return startBuild();
    if (boardFolded) return foldBoard(false);
    setPanel("lessons");
  };
  const startPaint = (to: HouseRoomId | "out") => {
    setTarget(to);
    toMode("paint");
  };
  /** The outside is seen with the front shut, a room with it open. */
  const showTarget = (to: HouseRoomId | "out") => {
    setTarget(to);
    if (to === "out" && opened) {
      setOpened(false);
      house.current?.openFront(false);
    }
    if (to !== "out" && !opened) {
      setOpened(true);
      house.current?.openFront(true);
    }
  };
  const buy = async (id: HouseRoomId) => {
    const item = ShopAPI.item(houseItemId(id));
    if (!item || busy) return;
    setBusy(true);
    setNote(null);
    grown.current = id;
    const why = await buyItem(learner, item);
    setBusy(false);
    if (why) {
      grown.current = undefined;
      return setNote(t(`shop.refused.${why}`));
    }
    playSound("pop");
    setWon(id);
    setPick(null);
  };
  const paint = (id: PaintId) => {
    if (target === "out") change({ out: id });
    else change({ paint: { ...style.paint, [target]: id } });
  };
  const colours = PAINT_IDS.map((id) => ({ id, label: t(`world.house.colour.${id}`), color: PAINTS[id].rug }));

  /* Out by the front door, then on along the City's street, where the same house stands. */
  const [going, setGoing] = useState(false);
  const leaving = useRef<(then: () => void) => void>((then) => then());
  const goTo = async (to?: CityPlaceId) => {
    if (!onOutside) return;
    setAsking(false);
    setPanel(null);
    /* No 3D street to walk down: straight there. */
    if (!house.current) return leaving.current(() => onOutside(to));
    toMode("home");
    setRoom(null);
    setOpened(false);
    setGoing(true);
    const there = await house.current.leave();
    if (!here.current) return;
    setGoing(false);
    /* No fade: it is the same world, and Koda just goes on. */
    if (there) onOutside(to);
  };
  /** The street was tapped: out into the City. Not while the child builds or chooses. */
  const street = useRef(() => {});
  street.current = () => {
    if (mode === "home" && !busy && !panel && !asking && !going) void goTo();
  };
  const sent = useRef(errand);
  const runErrand = () => {
    const now = sent.current;
    sent.current = undefined;
    if (now) void goTo(now.to);
  };
  const later = useRef(runErrand);
  later.current = runErrand;
  useEffect(() => {
    /* The 3D never came: do not leave the child waiting. */
    const wait = setTimeout(() => later.current(), 8000);
    return () => clearTimeout(wait);
  }, []);
  useEffect(() => { onRoom?.(opened ? room ?? "bedroom" : null); }, [opened, room, onRoom]);

  const back = panel ? () => setPanel(null) : asking ? () => setAsking(false) : mode !== "home" ? goHome : opened ? toggleFront : onBack;
  const still = (
    <div className="grid h-full place-items-center gap-2 bg-gradient-to-b from-sky-100 to-emerald-100 pb-72 pt-16">
      <div className="flex items-end gap-2"><HouseIcon look={style.look} paint={style.out} size={170} /><div className="h-28 w-16"><KodaFullBody avatar={avatar} outfit={outfit} /></div></div>
    </div>
  );

  const dock = () => {
    if (mode === "build") {
      const missing = pick && missingFor(pick, built);
      const short = pick ? priceOf(pick) - balance : 0;
      return (
        <div className="space-y-3">
          <GlassTiles label={t("world.house.build")} chosen={pick} disabled={busy} onPick={(id) => { setNote(null); setWon(null); if (built.includes(id)) openRoom(id); else setPick(id); }}
            tiles={HOUSE_ROOM_IDS.map((id) => ({
              id, label: roomName(id), picture: <RoomIcon id={id} />,
              state: built.includes(id) ? "done" as const : missingFor(id, built) ? "locked" as const : undefined,
              note: built.includes(id) ? undefined : <GlassCoins n={priceOf(id)} />,
            }))} />
          <div aria-live="polite" className="space-y-2">
            {note && <p role="alert" className="text-center text-sm font-bold text-rose-700">{note}</p>}
            {won ? (
              <>
                <p role="status" className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-100/80 p-3 text-sm font-bold text-emerald-900"><Sparkles aria-hidden className="size-4 shrink-0" />{t(next ? "world.house.won" : "world.house.wonAll", { room: roomName(won) })}</p>
                <GlassButton primary big wide icon={<DoorOpen />} onClick={() => openRoom(won)}>{t("world.house.see")}</GlassButton>
              </>
            ) : !pick ? <p className={`${GLASS_TEXT} text-center`}>{t(next ? "world.house.pick" : "world.house.allBuilt")}</p>
            : missing ? <p className={`${GLASS_TEXT} text-center`}>{t("world.house.first", { room: roomName(missing) })}</p>
            : short > 0 ? (
              <>
                <p className={`${GLASS_TEXT} text-center`}>{t("world.house.more", { room: roomName(pick), count: num(short) })}</p>
                <GlassButton primary big wide icon={<BookOpen />} onClick={() => setPanel("plan")}>{t("shop.learnToEarn")}</GlassButton>
              </>
            ) : (
              <GlassButton primary big wide icon={<Hammer />} disabled={busy} aria-busy={busy} data-testid="house-build" onClick={() => void buy(pick)}>
                {t("world.house.buildFor", { count: num(priceOf(pick)) })}
              </GlassButton>
            )}
          </div>
        </div>
      );
    }
    if (mode === "look") {
      return (
        <GlassTiles label={t("world.house.look")} chosen={style.look} onPick={(look) => change({ look })}
          tiles={HOUSE_LOOK_IDS.map((id) => ({ id, label: t(`world.house.looks.${id}`), picture: <HouseIcon look={id} paint={style.out} /> }))} />
      );
    }
    if (mode === "paint") {
      return (
        <div className="space-y-3">
          <GlassTiles<HouseRoomId | "out"> label={t("world.house.paintWhat")} chosen={target} onPick={showTarget}
            tiles={[
              { id: "out", label: t("world.house.outside"), picture: <HouseIcon look={style.look} paint={style.out} /> },
              ...built.map((id) => ({ id, label: roomName(id), picture: <RoomIcon id={id} /> })),
            ]} />
          <GlassSwatches label={t("world.house.paint")} colors={colours} value={target === "out" ? style.out : style.paint[target] ?? roomById(target).paint} onPick={paint} />
          {target === "out" && style.out && <div className="text-center"><GlassButton quiet onClick={() => change({ out: undefined })}>{t("world.house.ownColour")}</GlassButton></div>}
        </div>
      );
    }
    if (mode === "room" && room) {
      const on = !style.off.includes(room);
      const doing = roomById(room).play;
      return (
        <div className="space-y-3">
          {room === "study" ? (
            <div className="grid gap-2">
              <PlanButton onClick={() => { house.current?.play(); setPanel("plan"); }} />
              {(onOutside ?? onRead) && <GlassButton big wide icon={<NotebookPen />} onClick={() => (onOutside ? void goTo("library") : onRead?.())}>{t("world.home.focus.read")}</GlassButton>}
            </div>
          ) : doing && (
            <GlassButton primary big wide onClick={() => house.current?.play()}>{t(`world.house.do.${doing}`)}</GlassButton>
          )}
          <div className="grid grid-cols-2 gap-2">
            <GlassButton wide icon={on ? <LampDesk /> : <Lamp />} aria-pressed={on} onClick={() => change({ off: on ? [...style.off, room] : style.off.filter((x) => x !== room) })}>
              {t(on ? "world.house.lightOff" : "world.house.lightOn")}
            </GlassButton>
            <GlassButton wide icon={<Paintbrush />} onClick={() => startPaint(room)}>{t("world.house.paint")}</GlassButton>
          </div>
        </div>
      );
    }
    return (
      <div className="space-y-1.5 sm:space-y-2.5">
        <div className="px-1 sm:space-y-1">
          <p className="flex min-h-8 sm:min-h-9 items-center pr-12 text-base font-black text-ink">{t(`world.house.rank.${houseRank(built.length)}`)}</p>
          <div className="pr-11 sm:pr-0"><GlassProgress done={built.length} total={total} label={t("world.house.rooms", { done: num(built.length), total: num(total) })} /></div>
          {next && (
            <p className="text-[13px] font-semibold text-slate-900 sm:text-sm">
              {priceOf(next) > balance ? t("world.house.nextMore", { room: roomName(next), count: num(priceOf(next) - balance) }) : t("world.house.nextReady", { room: roomName(next) })}
            </p>
          )}
        </div>
        {inside.length > 0 && onAct && onBye && <GuestsHere guests={inside} onAct={(kind) => { house.current?.act(kind); onAct(kind); }} onBye={onBye} />}
        <PlanButton onClick={() => setPanel("plan")} />
        <GlassTiles fit label={t("world.house.title")} onPick={(id) => {
          if (id === "build") startBuild();
          else if (id === "bedroom") toBedroom();
          else if (id === "front") toggleFront();
          else if (id === "look") {
            if (opened) toggleFront();
            toMode("look");
          } else {
            if (opened) toggleFront();
            startPaint("out");
          }
        }} tiles={[
          { id: "build", label: t("world.house.build"), picture: <Hammer className="text-violet-700" />, dot: Boolean(next && priceOf(next) <= balance) },
          { id: "bedroom", label: roomName("bedroom"), picture: <BedDouble className="text-pink-600" /> },
          { id: "front", label: t(opened ? "world.house.close" : "world.house.open"), picture: opened ? <DoorClosed className="text-sky-700" /> : <DoorOpen className="text-sky-700" /> },
          { id: "look", label: t("world.house.look"), picture: <HouseIcon look={style.look} paint={style.out} /> },
          { id: "paint", label: t("world.house.paint"), picture: <Paintbrush className="text-emerald-700" /> },
        ]} />
        {appPlaces && appPlaces.length > 0 && onPlace && (
          <GlassChips title={t("world.home.goTo")} items={appPlaces} show={2} moreLabel={(n) => t("world.home.moreShow", { n: num(n) })} onPick={(id) => (WALKED[id] && onOutside ? void goTo(WALKED[id]) : onPlace(id))} />
        )}
      </div>
    );
  };
  /** A panel or the map is up: the header keeps only Back, so its buttons never crowd on a phone. */
  const covering = Boolean(panel) || asking;
  const dockTitle = mode === "build" ? t("world.house.build") : mode === "look" ? t("world.house.look") : mode === "paint" ? t("world.house.paint") : mode === "room" && room ? roomName(room) : undefined;
  const appPanel = panels?.find((p) => `app:${p.id}` === shownPanel.mounted);

  return (
    <WorldScreen title={t("world.house.title")} hideTitle open={shared} onBack={back} backLabel={t("world.home.back")} tint="#e0f2fe" testId="my-house"
      lead={status?.((id) => setPanel(`app:${id}`)) ?? <GlassCoins chip n={balance} label={t("world.home.shop.balance", { count: num(balance) })} testId="house-balance" />}
      action={<>
        {onPlainView && !covering && (
          <GlassTopButton icon={<LayoutList aria-hidden />} aria-label={t("world.home.plainView")} text={t("world.home.plainView")} onClick={onPlainView} />
        )}
        {onOutside && !covering && (
          <MapButton onClick={() => setAsking(true)} />
        )}
      </>}>
      {(leave) => (leaving.current = leave, (
        <WorldPlanProvider completedLevels={onPlanStep ? completedLevels : undefined}>
          <div className="relative min-h-0 flex-1 [&>*]:h-full">
            <OutdoorView place="house" build={build} label={t("world.house.title")} outfit={outfit} fallback={still} loading={<WorldLoading />} onSlow={onPlainView ? slow.ask : undefined}
              onPick={(id) => {
                if (busy || panel || asking) return;
                if (id.startsWith("room:")) {
                  const at = id.slice(5) as HouseRoomId;
                  /* While choosing colours, a tap on a room is the room to paint. */
                  if (mode === "paint") showTarget(at);
                  else if (mode !== "look") openRoom(at);
                } else if (id === "sign:hide") foldBoard(true);
                else if (id === "sign") tapBoard();
                /* A place seen from the garden: Koda walks there. */
                else if (id.startsWith("place:") && mode === "home") void goTo(id.slice(6) as CityPlaceId);
              }}
              onReady={(handle) => {
                house.current = handle;
                if (onOutside) handle.onStreet = () => street.current();
                handle.onDoor = doorSound;
                handle.setVisitors(shownVisitors.current);
                handle.show(now.current.view);
                handle.setPhase(now.current.phase);
                handle.setCover(cover.current);
                if (room) handle.visit(room);
                else if (opened) handle.openFront(true);
                if (!sent.current) handle.settle();
                later.current();
              }} />
          </div>
          {onlineNow > 0 && !panel && !asking && (
            <GlassStatusRow left={<GlassOnlineChip testId="house-online" text={t("world.home.friendsOnline", { count: onlineNow })} onClick={() => setPanel("online")} />} />
          )}
          {notice}
          {going && (
            <p role="status" className="koda-glass pointer-events-none absolute left-1/2 top-20 z-10 -translate-x-1/2 rounded-full px-4 py-2 text-sm font-black text-violet-900">{t("world.house.route.going")}</p>
          )}
          {!shownPanel.mounted && !shownAsk.mounted && (
            <ZoomButtons above={covered > 0.12 ? covered : 0} onZoom={(f) => house.current?.zoom(f)} inLabel={t("world.city.zoomIn")} outLabel={t("world.city.zoomOut")}>
            </ZoomButtons>
          )}
          {!shownPanel.mounted && !shownAsk.mounted && (
            <GlassDock key={mode} label={dockTitle ?? t("world.house.title")} title={dockTitle} closeLabel={t("common.close")}
              fold={mode === "home" ? { id: "house", icon: <House className="size-7" />, openLabel: t("world.house.showMenu"), foldLabel: t("world.house.hideMenu"), dot: Boolean(next && priceOf(next) <= balance) } : undefined}
              onClose={mode === "home" || busy ? undefined : mode === "paint" && room ? () => toMode("room") : goHome}
              onCover={(part) => { cover.current = part; setCovered(part); house.current?.setCover(part); }}>
              {dock()}
            </GlassDock>
          )}
          {shownPanel.mounted && (
            <GlassPanel leaving={shownPanel.leaving} closeLabel={t("world.home.close")} onClose={() => setPanel(null)} title={appPanel?.title ?? t(PANEL_TITLE[shownPanel.mounted] ?? "world.home.plan")}
              badge={appPanel || shownPanel.mounted in PANEL_TITLE ? undefined : { icon: <BookOpen className="size-6" />, tint: "violet" }}>
              {appPanel ? appPanel.render(() => setPanel(null))
                : shownPanel.mounted === "online" ? online && <OnlineFriends view={{ ...online, friends: online.friends.filter((f) => !f.away) }} onVisit={onVisit} />
                : shownPanel.mounted === "lessons" ? (
                  <LessonBoard {...lessons} onBuild={() => { setPanel(null); startBuild(); }} onHide={() => { setPanel(null); foldBoard(true); }} />
                ) : <PlanPanel onStep={(step) => onPlanStep?.(step)} onOpenHome={() => onOpenPlan?.()} onClose={() => setPanel(null)} />}
            </GlassPanel>
          )}
          {slow.shown.mounted && !pauseSuggestions && (
            <GlassBubble leaving={slow.shown.leaving} title={t("world.house.slow")} actions={[
              { label: t("world.home.plainView"), primary: true, onClick: () => { slow.close(); onPlainView?.(); } },
              { label: t("world.home.stay"), onClick: slow.close },
            ]} />
          )}
          {shownAsk.mounted && (
            <CityMap learner={learner} at="home" leaving={shownAsk.leaving} onPick={(id) => void goTo(id)} onClose={() => setAsking(false)}
              footer={<GlassButton wide onClick={() => void goTo()}>{t("world.city.justWalk")}</GlassButton>} />
          )}
        </WorldPlanProvider>
      ))}
    </WorldScreen>
  );
}
