import { useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import type { CityPlaceId } from "../city/places";
import { Armchair, BedDouble, BookOpen, DoorClosed, DoorOpen, Hammer, House, Lamp, LampDesk, LayoutList, Music2, NotebookPen, Paintbrush, Shirt, ShoppingBag, Smile, Sparkles } from "lucide-react";
import { KodaFullBody } from "../../components/KodaFullBody";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import { GlassTopButton } from "../../skills/kit/world3d/ui/GlassTopButton";
import { formatNumber, useT } from "../../lib/i18n";
import { useCoinBalance } from "../../lib/coinLedger";
import { ShopAPI, buyItem, ownedFurniture, useDressAccess, useShop } from "../../lib/shop";
import { HOUSE_ROOM_IDS, houseItemId, missingFor, nextRoom, type HouseRoomId } from "../../lib/houseParts";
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
import { useWorldNews } from "../news/useWorldNews";
import { BedPanel, CharactersPanel, FocusPanel, FurnitureShopPanel, PlanPanel, PlayPanel, WardrobePanel } from "../panels";
import { WorldPlanProvider, useWorldPlanSummary } from "../panels/PlanPanel";
import { wayArrow } from "../../skills/kit/world3d/guide/way";
import { WayPin } from "../../skills/kit/world3d/guide/WayPin";
import { WayOfferView, type WayPlaces } from "../../skills/kit/world3d/guide/WayChoices";
import { useWayOffer } from "../../skills/kit/world3d/guide/useWayOffer";
import { useWayWords } from "../way/useWayWords";
import { wayHelpFor } from "../way/wayHelp";
import { learnerAge } from "../../lib/childProfile";
import { useSession } from "../../lib/sync";
import { useMotionOK } from "../../skills/kit/motion";
import { useOutfit } from "../useOutfit";
import { useDoorSound } from "../useDoorSound";
import { useSlowAsk } from "../useSlowAsk";
import { FIRST_IDEA_MS, homeOffers, useSuggestions } from "../useSuggestions";
import { PieceThumb } from "../home/PieceThumb";
import { useFurnitureShop } from "../home/useFurnitureShop";
import { FURNITURE_SETS } from "../home/homeStyles";
import { spotById, type SpotId } from "../home/spots";
import { markBreak } from "../kodaSuggest";
import { SessionTimeAPI, studyGateNow } from "../../lib/sessionTime";
import { bonusFor, type BonusGame } from "../../lib/roomRewards";
import type { Suggestion } from "../../skills/kit/world3d/brain/suggest";
import { housePiece, soldShape } from "./housePieces";
import { MapButton } from "../MapButton";
import { WorldScreen } from "../WorldScreen";
import { IdeaBubble } from "../IdeaBubble";
import { WorldLoading } from "../WorldLoading";
import { GuestsHere } from "./HouseGuests";
import { WALKED } from "./streetRoutes";
import { HouseIcon, RoomIcon } from "./HouseIcon";
import { LessonBoard } from "./LessonBoard";
import type { HouseSign } from "./houseSign";
import { buildHouse, type HouseHandle, type HouseView } from "./houseScene";
import { roomPaint, spotKey, useBuilt, useHouseStyle } from "./houseState";
import { usePlanScreen } from "./usePlanScreen";
import { HOUSE_LOOK_IDS, PAINTS, PAINT_IDS, type PaintId } from "./looks";
import { houseRank, roomById } from "./rooms";

type Mode = "home" | "build" | "look" | "paint" | "room" | "furniture";
/** The bedroom's own panels, opened from its furniture. */
type BedroomSpot = Exclude<SpotId, "shelf" | "box">;
const BEDROOM_SPOTS: Readonly<Record<string, BedroomSpot>> = { wardrobe: "wardrobe", mirror: "characters", bed: "bed", desk: "focus" };
const QUIET_MS = 20_000;
/** What the folded menu says it covers. */
const MENU_FOLDED = 0.12;

/** The panels that are not the day's plan. */
const PANEL_TITLE: Readonly<Record<string, string>> = { online: "friends.onlineFriends.title", lessons: "world.house.sign.title", shop: "world.home.shop.title" };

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
 * swings open: every room is here, and Koda walks from one to the next, up and
 * down the stairs. Colours and styles are free; rooms and furniture cost coins,
 * and the server sells those.
 */
export function HousePage({ learner, status, panels, appPlaces, onPlace, onBack, onPlainView, onOutside, onPlanStep, onOpenPlan, onRead, completedLevels, pauseSuggestions, online, notice, onVisit, onRoom, onShop, lessonTitle, startSpot, startGoal, fromOutside, guests = [], onAct, onBye, news: newsOpeners }: ComponentProps<typeof KodaHomePage> & {
  /** The room Koda is in now, for friends who visit. */
  onRoom?(room: HouseRoomId | null): void;
  guests?: readonly HouseGuest[];
  onAct?(kind: HouseAct["kind"]): void;
  onBye?(friend: string): void;
}) {
  const { t, language } = useT();
  const num = (n: number) => formatNumber(n, language);
  const avatar = useKodaAvatar();
  const outfit = useOutfit(learner, avatar);
  const balance = useCoinBalance(learner);
  useShop();
  const { owned, built } = useBuilt(learner);
  const furniture = useMemo(() => new Set(ownedFurniture(learner)), [learner, owned]); // eslint-disable-line react-hooks/exhaustive-deps
  const [style, change] = useHouseStyle(learner);
  const phase = useDayPhase(useCityTime().rules);
  const roomName = (id: HouseRoomId) => t(`world.house.room.${id}`);
  const lessons = useLessonCounts(completedLevels);
  /** The child folded the screen away: a small plate with the number stands there. */
  const [boardFolded, foldBoard] = useFolded("lesson-board");
  const total = HOUSE_ROOM_IDS.length;

  const lessonWords = lessons.total ? `${num(lessons.total)} ${t("world.house.sign.lessons", { count: lessons.total })}` : undefined;
  const planScreen = usePlanScreen(learner, lessonWords);
  const sign = useMemo<HouseSign>(() => {
    if (planScreen) return { lines: ["", "", ""], plan: planScreen, ...(boardFolded ? { folded: planScreen.count } : {}) };
    if (!lessons.total) return { lines: [t("world.house.title"), `${num(built.length)}/${num(total)}`, t("world.house.sign.rooms")] };
    const words = t("world.house.sign.lessons", { count: lessons.total });
    return {
      lines: [t("world.house.sign.top"), num(lessons.total), words],
      ...(lessons.subjects.length ? { lessons: { title: `${num(lessons.total)} ${words}`, subjects: lessons.subjects.map(({ tile, count }) => ({ picture: tile.customPicture ?? tile.art, count: num(count) })) } } : {}),
      ...(boardFolded ? { folded: num(lessons.total) } : {}),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planScreen, lessons, built, boardFolded, language]);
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
  /** The room Koda is on the way to. */
  const [heading, setHeading] = useState<HouseRoomId | null>(null);
  const { words, say } = useWayWords();
  const help = wayHelpFor(learnerAge(useSession(), learner));
  const motionOK = useMotionOK();
  const summary = useWorldPlanSummary();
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
  const next = nextRoom(built);
  const priceOf = (id: HouseRoomId) => ShopAPI.item(houseItemId(id))?.price ?? 0;

  const toMode = (m: Mode) => {
    setNote(null);
    setWon(null);
    setMode(m);
  };
  const goHome = () => {
    toMode("home");
    setRoom(null);
    walk.current = Promise.resolve(true);
    setHeading(null);
    house.current?.visit(null);
  };
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);
  const openRoom = (id: HouseRoomId) => {
    toMode("room");
    setOpened(true);
    setRoom(id);
    const trip = house.current?.visit(id) ?? Promise.resolve(true);
    walk.current = trip;
    /* The way there is shown only when Koda really has to walk. */
    const show = setTimeout(() => walk.current === trip && setHeading(id), 250);
    void trip.then((there) => {
      clearTimeout(show);
      if (!here.current || walk.current !== trip) return;
      setHeading((was) => { if (was && there) say(t("world.way.here")); return null; });
    });
  };
  /** Koda on the way to the room last asked for. */
  const walk = useRef<Promise<boolean>>(Promise.resolve(true));

  /* The bedroom's things: each opens its panel while Koda goes there and does it. */
  const dressAccess = useDressAccess(learner);
  const [dance, setDance] = useState<BonusGame>();
  const openSpot = (spot: BedroomSpot, style?: BonusGame) => {
    setDance(style);
    if (room !== "bedroom" || mode !== "room") openRoom("bedroom");
    setPanel(`spot:${spot}`);
  };
  const thenKoda = (does: (h: HouseHandle) => void) => void walk.current.then(() => here.current && house.current && does(house.current));

  /* Furniture: a spot in this room, and what stands there: the simple piece, or one from the Shop. */
  const shop = useFurnitureShop(learner);
  const [spot, setSpot] = useState(0);
  const [unlocked, setUnlocked] = useState<BonusGame>();
  const [shopItem, setShopItem] = useState<string>();
  const places = (id: HouseRoomId | null) => (id ? roomById(id).things.flatMap((x, i) => (soldShape(x.shape) ? [{ i, shape: x.shape }] : [])) : []);
  const startFurniture = (id: HouseRoomId, i = places(id)[0].i) => {
    if (room !== id) openRoom(id);
    setSpot(i);
    toMode("furniture");
  };
  const put = (id: HouseRoomId, i: number, piece: string) => change({ put: { ...style.put, [spotKey(id, i)]: piece } });
  /** From the Shop: into this room if it has a place for it, else the first room that does. */
  const bringIn = (piece: string) => {
    const shape = piece.split(":")[0];
    const at = [...(room ? [room] : []), ...built].flatMap((id) => places(id).filter((p) => p.shape === shape).map((p) => ({ id, i: p.i })))[0];
    if (!at) return;
    put(at.id, at.i, piece);
    setPanel(null);
    if (at.id !== room || mode !== "room") openRoom(at.id);
    thenKoda((h) => h.pose("celebrating"));
  };
  const buyPiece = async (id: string) => {
    const why = await shop.buy(id);
    if (why || !here.current) return why;
    const [item, piece] = id.split("|");
    bringIn(piece);
    const bonus = bonusFor(item);
    if (bonus && !studyGateNow().closed) setUnlocked(bonus);
    return null;
  };
  /** A thing in the room was tapped: Koda uses it, and the bedroom's open their panels. */
  const tapThing = (i: number) => {
    if (!room) return;
    const { shape } = roomById(room).things[i];
    if (mode === "furniture") return soldShape(shape) ? setSpot(i) : undefined;
    if (shape === "chest" && shop.on) return startFurniture(room, i);
    const at = room === "bedroom" ? BEDROOM_SPOTS[shape] : undefined;
    if (at && (at !== "wardrobe" || dressAccess)) openSpot(at);
    /* Bed and desk wait for their panel, which says when. */
    if (at !== "bed" && at !== "focus") house.current?.use(i);
  };
  const toggleLight = (id: HouseRoomId) => change({ off: style.off.includes(id) ? style.off.filter((x) => x !== id) : [...style.off, id] });

  const toggleFront = () => {
    house.current?.openFront(!opened);
    setOpened(!opened);
  };
  const startBuild = () => {
    goHome();
    setPick(next);
    toMode("build");
  };
  /** Folded: it opens again. A plan to do comes first; with it done, the lessons so far; before the first lesson, rooms to build. */
  const tapBoard = () => {
    if (planScreen) return boardFolded ? foldBoard(false) : setPanel(planScreen.finished && lessons.total ? "lessons" : "plan");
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
    setHeading(null);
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
  /* Sent to something in the house (the desk, a piece from the Shop), or just in by the front door from the City. */
  const inside0 = Boolean(startSpot || startGoal || fromOutside);
  useEffect(() => {
    if (!inside0) return;
    openRoom("bedroom");
    if (startGoal && shop.goal?.id === startGoal && shop.balance >= shop.goal.price && !studyGateNow().closed) {
      setShopItem(startGoal);
      setPanel("shop");
    } else if (startSpot === "box" && shop.on) setPanel("shop");
    else if (startSpot && startSpot !== "shelf" && startSpot !== "box") openSpot(startSpot);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Koda speaks up: soon after the child arrives, and when it has been quiet a while. */
  const newsHolding = useRef<() => boolean>(() => false);
  const { idea, setIdea, ask, take, notNow, text: ideaText } = useSuggestions({
    learner, lessonTitle,
    offers: () => homeOffers({ plan: Boolean(onPlanStep), outside: Boolean(onOutside) }).filter((o) => dressAccess || o.id !== "wardrobe"),
    busy: () => newsHolding.current() || Boolean(pauseSuggestions || panel || asking || going || busy || unlocked || notice || slow.shown.mounted || (mode !== "home" && mode !== "room")),
  });
  const ideaShown = usePresence(idea);
  const news = useWorldNews({
    learner, completedLevels, openers: newsOpeners,
    quiet: !(pauseSuggestions || panel || asking || going || busy || unlocked || notice || ideaShown.mounted || slow.shown.mounted || heading || mode !== "home"),
  });
  newsHolding.current = news.holding;
  useEffect(() => {
    const first = setTimeout(ask, FIRST_IDEA_MS);
    const later = setInterval(ask, QUIET_MS);
    return () => { clearTimeout(first); clearInterval(later); };
  }, [ask]);
  useEffect(() => { if (panel || asking || going || mode !== "home") setIdea(null); }, [panel, asking, going, mode, setIdea]);
  const takeIdea = (s: Suggestion) => {
    take(s);
    if (s.offer === "outside") setAsking(true);
    else if (s.offer === "library") void goTo("library");
    else if (s.offer === "plan") setPanel("plan");
    else openSpot(s.offer as BedroomSpot);
  };
  useEffect(() => { onRoom?.(opened ? room ?? "bedroom" : null); }, [opened, room, onRoom]);

  const back = panel ? () => setPanel(null) : asking ? () => setAsking(false) : mode === "furniture" ? () => toMode("room") : mode !== "home" ? goHome : opened ? toggleFront : onBack;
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
          <GlassSwatches label={t("world.house.paint")} colors={colours} value={target === "out" ? style.out : roomPaint(style, target)} onPick={paint} />
          {target === "out" && style.out && <div className="text-center"><GlassButton quiet onClick={() => change({ out: undefined })}>{t("world.house.ownColour")}</GlassButton></div>}
        </div>
      );
    }
    if (mode === "furniture" && room) {
      const list = places(room);
      const { shape } = roomById(room).things[spot];
      const stands = housePiece(shape, FURNITURE_SETS.find((s) => s === style.look) ?? null, furniture, style.put[spotKey(room, spot)]).id;
      const sold = shop.pieces();
      return (
        <div className="space-y-3">
          {list.length > 1 && <GlassTiles fit label={t("world.house.furniture")} chosen={String(spot)} onPick={(i) => setSpot(Number(i))}
            tiles={list.map((p) => ({ id: String(p.i), label: shop.pieceName(p.shape), picture: <PieceThumb id={p.shape} size={32} /> }))} />}
          <GlassTiles label={shop.pieceName(shape)} chosen={stands} onPick={(piece) => {
            if (piece === shape || furniture.has(piece)) return put(room, spot, piece);
            setShopItem(sold.find((x) => x.id.endsWith(`|${piece}`))?.itemId);
            setPanel("shop");
          }} tiles={[shape, ...sold.map((x) => x.id.split("|")[1]).filter((id) => id.split(":")[0] === shape)].map((id) => {
            const piece = sold.find((x) => x.id.endsWith(`|${id}`));
            return { id, label: shop.pieceName(id), picture: <PieceThumb id={id} size={40} />, note: piece && !piece.owned ? <GlassCoins n={piece.price} /> : undefined };
          })} />
          {shop.on && <GlassButton wide icon={<ShoppingBag />} onClick={() => { setShopItem(undefined); setPanel("shop"); }}>{t("world.house.shop")}</GlassButton>}
        </div>
      );
    }
    if (mode === "room" && room) {
      const on = !style.off.includes(room);
      const doing = roomById(room).play;
      return (
        <div className="space-y-3">
          {room === "bedroom" ? (
            <GlassTiles fit label={roomName(room)} onPick={(id) => openSpot(id)} tiles={[
              ...(dressAccess ? [{ id: "wardrobe" as const, label: t("world.home.panel.wardrobe"), picture: <Shirt className="text-violet-700" /> }] : []),
              { id: "characters", label: t("world.home.spot.characters"), picture: <Smile className="text-pink-600" /> },
              { id: "play", label: t("world.house.do.dance"), picture: <Music2 className="text-emerald-700" /> },
              { id: "focus", label: t("world.home.spot.focus"), picture: <LampDesk className="text-sky-700" /> },
              { id: "bed", label: t("world.home.panel.bed"), picture: <BedDouble className="text-indigo-600" /> },
            ]} />
          ) : room === "study" ? (
            <div className="grid gap-2">
              <PlanButton onClick={() => { house.current?.play(); setPanel("plan"); }} />
              {(onOutside ?? onRead) && <GlassButton big wide icon={<NotebookPen />} onClick={() => (onOutside ? void goTo("library") : onRead?.())}>{t("world.home.focus.read")}</GlassButton>}
            </div>
          ) : doing && (
            <GlassButton primary big wide onClick={() => house.current?.play()}>{t(`world.house.do.${doing}`)}</GlassButton>
          )}
          <GlassTiles fit label={t("world.house.inRoom")} onPick={(id) => (id === "light" ? toggleLight(room) : id === "paint" ? startPaint(room) : startFurniture(room))} tiles={[
            ...(places(room).length ? [{ id: "furniture" as const, label: t("world.house.furniture"), picture: <Armchair className="text-violet-700" /> }] : []),
            { id: "light", label: t(on ? "world.house.lightOff" : "world.house.lightOn"), picture: on ? <LampDesk className="text-pink-600" /> : <Lamp className="text-slate-600" /> },
            { id: "paint", label: t("world.house.paint"), picture: <Paintbrush className="text-emerald-700" /> },
          ]} />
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
          else if (id === "bedroom") openRoom("bedroom");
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
  const dockTitle = mode === "build" ? t("world.house.build") : mode === "look" ? t("world.house.look") : mode === "paint" ? t("world.house.paint") : (mode === "room" || mode === "furniture") && room ? roomName(room) : undefined;
  const at = shownPanel.mounted?.startsWith("spot:") ? (shownPanel.mounted.slice(5) as BedroomSpot) : null;
  const spotPanel = (id: BedroomSpot) => {
    switch (id) {
      case "wardrobe": return null; // The dressing room uses the whole screen.
      case "characters": return <CharactersPanel />;
      case "bed": return <BedPanel onSleep={(on) => (on ? thenKoda((h) => h.sleep(true)) : house.current?.sleep(false))} />;
      case "focus": return <FocusPanel learner={learner} onStudy={(on) => (on ? thenKoda((h) => h.study(true)) : house.current?.study(false))} onRead={onOutside ? () => void goTo("library") : onRead} />;
      case "play": return <PlayPanel learner={learner} initialDance={dance} onDressUp={dressAccess ? () => setPanel("spot:wardrobe") : undefined} onShopItem={(id) => { setShopItem(id); setPanel("shop"); }}
        onPose={(p) => house.current?.pose(p)} onDance={(m) => house.current?.dance(m)} onPlan={onPlanStep ? () => setPanel("plan") : undefined}
        /* A whole dance is a real break: study minutes count again from here. */
        onBreak={() => markBreak(learner, SessionTimeAPI.spentToday(learner))} />;
    }
  };
  const talking = !panel && !asking && !going;
  /* Its menu folded away, the house itself shows where to go. Lessons are at the desk in the study. */
  const offer = useWayOffer<WayPlaces<HouseRoomId>>({
    pose: () => house.current?.way?.koda(),
    wait: () => help.wait,
    opens: help.opens,
    busy: mode !== "home" || covered > MENU_FOLDED || !talking || Boolean(heading || busy || notice || unlocked || pauseSuggestions || ideaShown.mounted || slow.shown.mounted || news.active),
    make() {
      const eye = house.current?.way;
      if (!eye) return null;
      const picture = (id: HouseRoomId) => ({ id, label: roomName(id), picture: <RoomIcon id={id} />, arrow: wayArrow(eye, id, true) });
      const lesson = summary && summary.done < summary.total && built.includes("study") ? { ...picture("study"), note: t("todayPlan.title"), done: summary.done, total: summary.total } : undefined;
      return { first: lesson, choices: built.filter((id) => id !== lesson?.id).slice(0, help.places - (lesson ? 1 : 0)).map(picture) };
    },
  });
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
                if (id === "lamp") return void (room && mode !== "paint" && toggleLight(room));
                if (id.startsWith("thing:")) return void (mode !== "paint" && tapThing(Number(id.slice(6))));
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
                /* From the garden, or back from the City: the way in starts where Koda stands. */
                if (!room && !opened) handle.settle();
                else if (room) walk.current = handle.visit(room);
                else handle.openFront(true);
              }} />
          </div>
          {(onlineNow > 0 || news.chip) && !panel && !asking && !news.telling && !ideaShown.mounted && (
            <GlassStatusRow right={news.chip} left={onlineNow > 0 && <GlassOnlineChip testId="house-online" text={t("world.home.friendsOnline", { count: onlineNow })} onClick={() => setPanel("online")} />} />
          )}
          {notice}
          {heading && !covering && <WayPin source={() => house.current?.way} to={heading} sides={false} covered={covered} motion={motionOK} picture={<RoomIcon id={heading} />} label={roomName(heading)}
            words={help.words ? words : null} onWord={(w) => say(words[w])} />}
          <WayOfferView offer={offer} title={t("world.city.whereTo")} onPick={(id) => { offer.close(); openRoom(id); }} />
          {going && (
            <p role="status" className="koda-glass pointer-events-none absolute left-1/2 top-20 z-10 -translate-x-1/2 rounded-full px-4 py-2 text-sm font-black text-violet-900">{t("world.house.route.going")}</p>
          )}
          {!shownPanel.mounted && !shownAsk.mounted && !news.listing && (
            <ZoomButtons aside={Boolean(offer.shown)} above={covered > 0.12 ? covered : 0} onZoom={(f) => house.current?.zoom(f)} inLabel={t("world.city.zoomIn")} outLabel={t("world.city.zoomOut")}>
            </ZoomButtons>
          )}
          {!shownPanel.mounted && !shownAsk.mounted && !news.listing && (
            <GlassDock key={mode} label={dockTitle ?? t("world.house.title")} title={dockTitle} closeLabel={t("common.close")}
              fold={mode === "home" ? { id: "house", icon: <House className="size-7" />, openLabel: t("world.house.showMenu"), foldLabel: t("world.house.hideMenu"), dot: Boolean(next && priceOf(next) <= balance) } : undefined}
              onClose={mode === "home" || busy ? undefined : (mode === "paint" || mode === "furniture") && room ? () => toMode("room") : goHome}
              onCover={(part) => { cover.current = part; setCovered(part); house.current?.setCover(part); }}>
              {dock()}
            </GlassDock>
          )}
          {panel === "spot:wardrobe" && dressAccess && <WardrobePanel learner={learner} onShop={onOutside ? () => void goTo("shop") : onShop} onClose={() => setPanel(null)} />}
          {shownPanel.mounted && at !== "wardrobe" && (
            <GlassPanel leaving={shownPanel.leaving} closeLabel={t("world.home.close")} onClose={() => setPanel(null)} title={appPanel?.title ?? t(at ? spotById(at).title! : PANEL_TITLE[shownPanel.mounted] ?? "world.home.plan")}
              badge={appPanel || at || shownPanel.mounted in PANEL_TITLE ? undefined : { icon: <BookOpen className="size-6" />, tint: "violet" }}>
              {appPanel ? appPanel.render(() => setPanel(null))
                : at ? spotPanel(at)
                : shownPanel.mounted === "shop" ? <FurnitureShopPanel {...shop.panel} pieces={shop.pieces()} startItem={shopItem} onBuy={buyPiece} onPlace={(id) => bringIn(id.split("|")[1])} />
                : shownPanel.mounted === "online" ? online && <OnlineFriends view={{ ...online, friends: online.friends.filter((f) => !f.away) }} onVisit={onVisit} />
                : shownPanel.mounted === "lessons" ? (
                  <LessonBoard {...lessons} onBuild={() => { setPanel(null); startBuild(); }} onHide={() => { setPanel(null); foldBoard(true); }} />
                ) : (
                  <div className="space-y-3">
                    <PlanPanel onStep={(step) => onPlanStep?.(step)} onOpenHome={() => onOpenPlan?.()} onClose={() => setPanel(null)} />
                    {lessonWords && <GlassButton wide icon={<Sparkles />} onClick={() => setPanel("lessons")}>{t("world.house.sign.title")} · {num(lessons.total)}</GlassButton>}
                  </div>
                )}
            </GlassPanel>
          )}
          {slow.shown.mounted && !pauseSuggestions && (
            <GlassBubble leaving={slow.shown.leaving} title={t("world.house.slow")} picture={<LayoutList className="text-violet-700" />} actions={[
              { label: t("world.home.plainView"), primary: true, onClick: () => { slow.close(); onPlainView?.(); } },
              { label: t("world.home.stay"), onClick: slow.close },
            ]} />
          )}
          {unlocked && talking && !pauseSuggestions && (
            <GlassBubble title={t("roomGoal.unlocked", { game: t(`world.dance.style.${unlocked}`) })} picture={<Music2 className="text-emerald-700" />} actions={[
              { label: t("roomGoal.danceNow"), primary: true, onClick: () => { setUnlocked(undefined); if (!studyGateNow().closed) openSpot("play", unlocked); } },
              { label: t("world.home.idea.notNow"), onClick: () => setUnlocked(undefined) },
            ]} />
          )}
          {!unlocked && talking && ideaShown.mounted && !pauseSuggestions && !slow.shown.mounted && (
            <IdeaBubble idea={ideaShown.mounted} text={ideaText(ideaShown.mounted)} learner={learner} leaving={ideaShown.leaving}
              onYes={() => takeIdea(ideaShown.mounted!)} onNotNow={() => notNow(ideaShown.mounted!)} onClose={() => setIdea(null)}
              onPlan={onPlanStep ? () => { setIdea(null); setPanel("plan"); } : undefined} />
          )}
          {news.view}
          {shownAsk.mounted && (
            <CityMap learner={learner} at="home" leaving={shownAsk.leaving} onPick={(id) => void goTo(id)} onClose={() => setAsking(false)}
              footer={<GlassButton wide onClick={() => void goTo()}>{t("world.city.justWalk")}</GlassButton>} />
          )}
        </WorldPlanProvider>
      ))}
    </WorldScreen>
  );
}
