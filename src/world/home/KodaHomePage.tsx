import { createRoutineVisit } from "../../skills/kit/world3d/brain/routine";
import { companionLine } from "../../lib/companion";
import { bonusFor, useRoomRewards, type BonusGame } from "../../lib/roomRewards";
import { useRunMode } from "../../skills/kit/world3d/ui/useRunMode";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { DoorOpen, LayoutList, Moon } from "lucide-react";
import { useCityTime } from "../city/useCityTime";
import { useDayPhase } from "../../skills/kit/world3d/time/useDayPhase";
import { GlassFoldingNotice } from "../../skills/kit/world3d/ui/GlassFoldingNotice";
import { GlassOnlineChip } from "../../skills/kit/world3d/ui/GlassOnlineChip";
import { GlassStatusRow } from "../../skills/kit/world3d/ui/GlassStatusRow";
import { ArrangeBar } from "../../skills/kit/world3d/ui/ArrangeBar";
import { moveTo, placesFor, putAway, slotOf, type Layout } from "../../skills/kit/world3d/house/furniture";
import { HOME_PIECE_BY_ID, HOME_SLOT_BY_ID, layoutInSet } from "./homeFurniture";
import { FURNITURE_SETS, type FurnitureSet } from "./homeStyles";
import { System } from "../../lib/sync/system";
import { loadHomeLayout, ownedPieces, saveHomeLayout, storedPieces, subscribeHomeLayout, tryPlace } from "./homeLayout";
import { ShopAPI, buyItem, useDressAccess } from "../../lib/shop";
import { playSound } from "../../utils/audio";
import { PieceThumb } from "./PieceThumb";
import { ChoiceBubble } from "../../skills/kit/world3d/ui/ChoiceBubble";
import { RoomMenu, roomBadge } from "./RoomMenu";
import { GlassBubble } from "../../skills/kit/world3d/ui/GlassBubble";
import { usePresence } from "../../skills/kit/world3d/ui/usePresence";
import { GlassPanel } from "../../skills/kit/world3d/ui/GlassPanel";
import { OnlineFriends } from "../../components/friends/OnlineFriends";
import { onlineCount, type OnlinePresenceView } from "../../lib/presence/useOnlinePresence";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { placeChoices } from "../city/placeChoices";
import { PlanPanel, BedPanel, WardrobePanel, CharactersPanel, PlayPanel, FocusPanel, BoxPanel, ThingsPanel, FurnitureShopPanel } from "../panels";
import { ZoomButtons } from "../../skills/kit/world3d/ui/GlassMenu";
import type { PlanStep } from "../../lib/todayPlan";
import { decline, remember, suggest, took, type Offer, type Suggestion } from "../../skills/kit/world3d/brain/suggest";
import { actFor } from "../../skills/kit/world3d/brain/acts";
import { localDayOf } from "../../lib/learning/learningLog";
import { useRewards, type RewardsView } from "../../lib/rewards";
import { loadMemory, markBreak, saveMemory, suggestContext } from "../kodaSuggest";
import { WorldPlanProvider } from "../panels/PlanPanel";
import { useDoorSound } from "../useDoorSound";
import { useSlowAsk } from "../useSlowAsk";

/** Asked once per phone: the slow-phone suggestion is a suggestion, not a nag. */
import { INTERESTS, useInterests } from "../../lib/interests";
import { SessionTimeAPI, hourLabel, studyGateNow, useStudyGate } from "../../lib/sessionTime";
import type { CityPlaceId } from "../city/places";
import { formatNumber, useT } from "../../lib/i18n";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import { useOutfit } from "../useOutfit";
import { World3D } from "../../skills/kit/world3d/World3D";
import { KodaFullBody } from "../../components/KodaFullBody";
import { UIButton } from "../../components/ui";
import { WorldScreen } from "../WorldScreen";
import { WorldLoading } from "../WorldLoading";
import { buildHomeRoom, type HomeHandle } from "./homeRoom";
import { HOME_SPOTS, spotById, type SpotId } from "./spots";

/**
 * Koda's Home: the room is the menu. Tap a piece of furniture (or its button
 * under the room) and Koda walks there while its panel opens. Works the same
 * with no WebGL: the buttons and panels are the whole home.
 */
/** A suggestion left alone goes away after this long. */
const IDEA_SECONDS = 9;
/** Koda's first suggestion, a moment after the child arrives. */
export const FIRST_IDEA_MS = 1500;
/** After one suggestion, Koda waits this long before the next (quiet spells come every few seconds). */
export const IDEA_GAP_MS = 3 * 60_000;

/**
 * What Koda's Home can offer a child, for Koda's suggestion brain: Today's plan
 * and the desk for study, the play mat and bed for a rest, a walk to the Library
 * for what they like, and the fun corners. Plan and outings only when the page
 * can start them.
 */
export function homeOffers({ plan, outside }: { plan: boolean; outside: boolean }): Offer[] {
  return [
    { id: "encourage", needs: ["encouragement"] },
    ...(plan ? [{ id: "plan", needs: ["finishSoon", "fixMistakes", "goalNear", "studyTime"] } satisfies Offer] : []),
    { id: "focus", needs: ["studyTime"] },
    { id: "play", needs: ["rest", "timesUp"] },
    { id: "bed", needs: ["bedtime", "timesUp"] },
    ...(outside ? [{ id: "library", needs: ["interest"], topics: INTERESTS } satisfies Offer] : []),
    { id: "wardrobe", needs: ["fun"] },
    { id: "characters", needs: ["fun"] },
    ...(outside ? [{ id: "outside", needs: ["fun"] } satisfies Offer] : []),
  ];
}

/** The room's place for each offer Koda can suggest (brain/acts). */
export const homePlaceOf = (offer: string): string | null =>
  offer === "plan" ? "focus" : offer === "library" || offer === "outside" ? "door" : (["focus", "play", "bed", "wardrobe", "characters"] as const).find((id) => id === offer) ?? null;

/** Koda's act never holds the words back longer than this. */
const ACT_MAX_MS = 6000;

/**
 * A pop-up the app adds to the room (its coins, its notifications), drawn in
 * the room's glass panel, one at a time with the room's own. Opened from `status`.
 */
export interface RoomPanel {
  id: string;
  title: string;
  render(close: () => void): React.ReactNode;
}

const FURNITURE_PREVIEW = "world.furniturePreview";

type AppPanelKey = `app:${string}`;
const isAppPanel = (open: string): open is AppPanelKey => open.startsWith("app:");

export function KodaHomePage({ title, backLabel, online, learner, lessonTitle, pauseSuggestions = false, onBack, onPlainView, onShop, onOutside, onRead, onPlanStep, onOpenPlan, startSpot, startGoal, fromOutside = false, completedLevels, status, panels, appPlaces, onPlace, notice, onVisit }: {
  learner: string;
  /** What the place is called, and where Back goes (the house: "Bedroom", back to "My house"). */
  title?: string;
  backLabel?: string;
  /** Buddies who share with this child: the room shows "2 online" only when some are, and a tap lists them. */
  online?: OnlinePresenceView;
  /** Something that just happened at the house (a friend knocks), over the scene. */
  notice?: React.ReactNode;
  /** Go to a friend's house, from the list of friends online. */
  onVisit?(friend: { id: string; name: string }): void;
  lessonTitle?(ref: string): string | undefined;
  pauseSuggestions?: boolean;
  /** Without it the room is the child's Home: no Back, and Plain view (when given) instead. */
  onBack?: () => void;
  /** The app's coins, XP and bell, at the top left (the room is the child's whole screen). */
  status?(openPanel: (id: string) => void): React.ReactNode;
  /** The app's pop-ups `status` opens. */
  panels?: readonly RoomPanel[];
  /** The app's other places, in the menu under "Go to". */
  appPlaces?: readonly { id: string; label: string; icon?: React.ReactNode }[];
  onPlace?(id: string): void;
  /** Switch to the usual Home page on this device. */
  onPlainView?: () => void;
  onShop(): void;
  /** Out of the front door to Koda Town. */
  /** Out of the front door into Koda City, heading for the place the child chose (none = just walk around). */
  onOutside?(to?: CityPlaceId): void;
  /** Start a step of Today's plan (shown in the room's menu when given). */
  onPlanStep?(step: PlanStep): void;
  /** Open Home's Today's plan (before Home has made today's plan). */
  onOpenPlan?(): void;
  /** Read a book in the Reading Room, from the desk. */
  onRead?(): void;
  startSpot?: SpotId;
  startGoal?: string;
  /** Back from Koda Town: Koda comes in through the front door. */
  fromOutside?: boolean;
  /** Stars per lesson: given, the room makes today's plan itself (for when it is the child's Home). */
  completedLevels?: Record<number, number>;
}) {
  const { t, language } = useT();
  /* Admin switches (the furniture preview) arrive after the room opens: redraw when they do. */
  const furniturePreview = useSyncExternalStore(System.subscribe, () => System.snapshot()[FURNITURE_PREVIEW] === true, () => false);
  const avatar = useKodaAvatar();
  const outfit = useOutfit(learner, avatar);
  /** The open panel: a spot in the room, or Today's plan. */
  const onlineNow = online ? onlineCount(online.friends) : 0;
  const [open, setOpen] = useState<SpotId | "plan" | "shop" | "things" | "online" | AppPanelKey | null>(startSpot ?? null);
  /** The open panel, kept a moment while it animates away. */
  const shown = usePresence(open);
  const [dressFromPlay, setDressFromPlay] = useState(false);
  const dressAccess = useDressAccess(learner);
  const dressing = dressAccess && (open === "wardrobe" || (open === "play" && dressFromPlay));
  useEffect(() => {
    if (!dressAccess && open === "wardrobe") setOpen(null);
  }, [dressAccess, open]);
  useEffect(() => { if (open !== "play") setDressFromPlay(false); }, [open]);
  const { bindRun, runButton, toggleRun, runSpeech } = useRunMode();
  const room = useRef<HomeHandle | null>(null);
  const where = useRef<SpotId>(startSpot ?? "play");
  /* SC10-07: the room follows the same clock and admin hours as the City (window sky, dimmer evenings). */
  const { rules: timeRules } = useCityTime();
  const phase = useDayPhase(timeRules);
  const phaseNow = useRef(phase);
  phaseNow.current = phase;
  useEffect(() => room.current?.setPhase?.(phase), [phase]);

  /* Moving the furniture: the room as this child has it, and the piece chosen to move. */
  const [layout, setLayoutState] = useState<Layout>(() => loadHomeLayout(learner));
  const layoutNow = useRef(layout);
  layoutNow.current = layout;
  const [arranging, setArranging] = useState(false);
  const arrangeShown = usePresence(arranging);
  const [chosen, setChosen] = useState<string | null>(null);
  const places = chosen ? placesFor(layout, chosen, HOME_PIECE_BY_ID, HOME_SLOT_BY_ID) : [];
  const choose = (id: string | null) => {
    setChosen(id);
    const where = id ? placesFor(layoutNow.current, id, HOME_PIECE_BY_ID, HOME_SLOT_BY_ID) : [];
    room.current?.markPlaces(where, id && slotOf(layoutNow.current, id) ? id : null);
  };
  /* Moves since Move furniture opened: Undo takes the last one back, Start again all of them. */
  const history = useRef<Layout[]>([]);
  const startLayout = useRef<Layout | null>(null);
  const [moves, setMoves] = useState(0);
  const applyLayout = (next: Layout, opts: { undo?: boolean; quick?: boolean } = {}) => {
    if (!opts.undo) history.current.push(layoutNow.current);
    setMoves(history.current.length);
    setLayoutState(next);
    layoutNow.current = next;
    saveHomeLayout(learner, next);
    setChosen(null);
    void room.current?.setLayout(next, { animate: true, quick: opts.quick });
  };
  /* Follow layout changes from the child's other devices. */
  const arrangingNow = useRef(false);
  arrangingNow.current = arranging;
  useEffect(() => {
    const pulled = () => {
      if (arrangingNow.current) return;
      const next = loadHomeLayout(learner);
      if (JSON.stringify(next) === JSON.stringify(layoutNow.current)) return;
      setLayoutState(next);
      layoutNow.current = next;
      void room.current?.setLayout(next, { animate: true, quick: true });
    };
    return subscribeHomeLayout(learner, pulled);
  }, [learner]);
  /* The furniture Shop in the room: each piece for sale, as `<itemId>|<pieceId>`, with its picture and price. */
  const roomRewards = useRoomRewards(learner);
  const [shopTarget, setShopTarget] = useState<string>();
  const [unlocked, setUnlocked] = useState<BonusGame | null>(null);
  const { closed } = useStudyGate();
  useEffect(() => {
    if (closed) setUnlocked(null);
  }, [closed]);
  const [dance, setDance] = useState<BonusGame | undefined>();
  const shopOn = ShopAPI.current().enabled;
  const shopSet = useRef<string | undefined>(undefined);
  const showItem = (id: string) => {
    setShopTarget(id);
    shopSet.current = ShopAPI.item(id)?.value.split(":")[1];
    setOpen("shop");
  };
  const initialGoal = useRef(startGoal);
  useEffect(() => {
    const id = initialGoal.current;
    initialGoal.current = undefined;
    if (id && roomRewards.goal?.id === id && roomRewards.balance >= roomRewards.goal.price &&
        !studyGateNow().closed) showItem(id);
  }, [roomRewards.goal, roomRewards.balance]);

  const furnitureForSale = () => {
    const { owned } = roomRewards;
    return ShopAPI.current().items
      .filter((it) => it.kind === "furniture" && (!it.hidden || owned.has(it.id)) && HOME_PIECE_BY_ID.has(it.value))
      .map((it) => ({
        id: `${it.id}|${it.value}`,
        itemId: it.id,
        bonus: bonusFor(it.id),
        canSave: Boolean(roomRewards.available(it.id)),
        set: it.value.split(":")[1] ?? "",
        label: pieceName(it.value),
        picture: (size: number) => <PieceThumb id={it.value} size={size} />,
        price: it.price,
        owned: owned.has(it.id),
      }));
  };
  /* A bought (or owned) piece comes into the room: Koda walks over and cheers; nowhere it fits = it waits in the toy box. */
  const bringIn = (piece: string) => {
    const next = tryPlace(layoutNow.current, piece);
    if (next && next !== layoutNow.current) applyLayout(next);
  };
  /* Trying a piece: it stands in the room for a look, nothing saved, with Buy and Not now. */
  const [trying, setTrying] = useState<{ id: string; piece: string } | null>(null);
  const tryingShown = usePresence(Boolean(trying));
  const [tryNote, setTryNote] = useState<string | null>(null);
  const tryPiece = (id: string) => {
    const piece = id.split("|")[1];
    const look = tryPlace(layoutNow.current, piece);
    if (!look) return;
    setOpen(null);
    setTryNote(null);
    setTrying({ id, piece });
    void room.current?.setLayout(look, { animate: true });
  };
  const stopTrying = (back = true) => {
    setTrying(null);
    void room.current?.setLayout(layoutNow.current, { animate: true, quick: true });
    if (back) setOpen("shop");
  };
  const buyPiece = async (id: string): Promise<string | null> => {
    const [itemId, piece] = id.split("|");
    const item = ShopAPI.current().items.find((it) => it.id === itemId);
    if (!item) return t("shop.refused.free");
    const refused = await buyItem(learner, item);
    if (refused) return t(`shop.refused.${refused}`);
    playSound("pop");
    setOpen(null);
    setTrying(null);
    bringIn(piece);
    const bonus = bonusFor(itemId);
    if (bonus && !studyGateNow().closed) setUnlocked(bonus);
    return null;
  };
  const startArranging = (withPiece?: string) => {
    setIdea(null);
    setOpen(null);
    setChosen(null);
    setArranging(true);
    history.current = [];
    startLayout.current = layoutNow.current;
    setMoves(0);
    room.current?.arrange(true);
    room.current?.look(null);
    /* From the toy box: that piece is chosen, its places glowing. */
    if (withPiece) choose(withPiece);
  };
  const undoMove = () => {
    const last = history.current.pop();
    if (last) applyLayout(last, { undo: true });
  };
  const resetMoves = () => {
    if (!startLayout.current) return;
    history.current = [];
    applyLayout(startLayout.current, { undo: true });
  };
  /* A styled piece goes by its set's look: "Khmer bed", "Space toy box". */
  const pieceName = (id: string) => {
    const piece = t(HOME_PIECE_BY_ID.get(id)?.label ?? id);
    const style = id.split(":")[1];
    return style ? t(`shop.furniture.${style}`, { piece: piece.toLowerCase() }) : piece;
  };
  /* Dragging a piece (the room tells the page): picked up = chosen; let go over a place = moved there. */
  const dragRef = useRef({ start: (piece: string) => choose(piece), drop: (piece: string, slot: string) => void [piece, slot] });
  const [dragging, setDragging] = useState(false);
  dragRef.current = {
    start: (piece) => {
      setDragging(true);
      choose(piece);
    },
    drop: (piece, slot) => {
      setDragging(false);
      const out = moveTo(layoutNow.current, piece, slot, HOME_PIECE_BY_ID, HOME_SLOT_BY_ID);
      if (out) applyLayout(out.layout, { quick: true });
      else {
        setChosen(null);
        room.current?.settle();
      }
    },
  };
  const stopArranging = () => {
    setArranging(false);
    setChosen(null);
    room.current?.arrange(false);
  };

  /** Koda's suggestion, from the brain: on arriving, and after standing quietly a while. */
  const [idea, setIdea] = useState<Suggestion | null>(null);
  const ideaShown = usePresence(idea);
  const interests = useInterests(learner) ?? [];

  /*
   * A slow phone: Koda suggests the plain view, once per phone, and the room
   * stays. Only when the room is the child's Home (there is a plain view to go to).
   */
  const doorSound = useDoorSound(learner);
  const { ask: askSlow, shown: slowShown, close: closeSlow } = useSlowAsk(Boolean(onPlainView), () => setIdea(null));

  const closePanel = useCallback(() => {
    setDance(undefined);
    setOpen(null);
  }, []);
  const go = useCallback((id: SpotId | "plan", style?: BonusGame) => {
    setUnlocked(null);
    setDance(style);
    setIdea(null);
    setOpen(id);
    /* Today's plan: Koda sits down at the desk, where the studying happens. */
    const spot: SpotId = id === "plan" ? "focus" : id;
    where.current = spot;
    room.current?.look(spot);
    if (id === "plan") room.current?.study(true);
    else void room.current?.walkTo(spot);
  }, []);
  /* Closing Today's plan: Koda gets up from the desk. */
  const wasPlan = useRef(false);
  useEffect(() => {
    if (wasPlan.current && open !== "plan" && open !== "focus") room.current?.study(false);
    wasPlan.current = open === "plan";
  }, [open]);

  const leaving = useRef(false);
  /** The screen's fade out, then go on: set by WorldScreen. */
  const fade = useRef<(then: () => void) => void>((then) => then());
  /* The door first asks where to go; then Koda walks out. */
  const [choosing, setChoosing] = useState(false);
  const whereTo = usePresence(choosing);
  const goOutside = useCallback(async (to?: CityPlaceId) => {
    if (!onOutside || leaving.current) return;
    leaving.current = true;
    setChoosing(false);
    setOpen(null);
    if (room.current) await room.current.goOutside();
    fade.current(() => onOutside(to));
  }, [onOutside]);
  const askWhere = useCallback(() => {
    if (!onOutside || leaving.current) return;
    setIdea(null);
    setOpen(null);
    setChoosing(true);
    void room.current?.wonder();
  }, [onOutside]);

  /*
   * Koda speaks up: soon after the child arrives, and after standing quietly a
   * while. Never over an open panel. Left alone, the bubble goes away again.
   */
  const likes = useRef(interests);
  likes.current = interests;
  /* The parent's goals (online only): Koda cheers when one is close. */
  const rewards = useRewards(learner);
  const goals = useRef<RewardsView["goals"] | null>(null);
  goals.current = rewards && rewards !== "offline" && rewards.enabled ? rewards.goals : null;
  /* Busy: a panel, a choice, the slow-phone question, arranging, leaving. Read after Koda's act. */
  const busy = useRef(false);
  busy.current = Boolean(pauseSuggestions || unlocked || trying || open || choosing || slowShown.mounted || arranging || leaving.current);
  const acting = useRef(false);
  /** When Koda last made a suggestion (0: not yet this visit). */
  const lastIdeaAt = useRef(0);
  // Loading from storage starts a fresh visit. Keep the running count until the room unmounts.
  const visit = useRef<{ learner: string; memory: ReturnType<typeof loadMemory> } | null>(null);
  const visitMemory = () => {
    if (visit.current?.learner !== learner) visit.current = { learner, memory: loadMemory(learner) };
    return visit.current.memory;
  };
  const persistMemory = (memory: ReturnType<typeof loadMemory>) => {
    visit.current = { learner, memory };
    saveMemory(learner, memory);
  };
  const routines = useRef<ReturnType<typeof createRoutineVisit> | null>(null);
  const routinePaused = Boolean(busy.current || idea);
  useEffect(() => {
    const visit = createRoutineVisit();
    routines.current = visit;
    const pause = () => {
      visit.pause(Date.now());
      room.current?.interruptRoutine?.();
    };
    pause();
    document.addEventListener("visibilitychange", pause);
    document.addEventListener("pointerdown", pause, true);
    document.addEventListener("keydown", pause, true);
    return () => {
      document.removeEventListener("visibilitychange", pause);
      document.removeEventListener("pointerdown", pause, true);
      document.removeEventListener("keydown", pause, true);
      routines.current = null;
    };
  }, [learner]);
  useEffect(() => {
    if (routinePaused) room.current?.interruptRoutine?.();
    else routines.current?.pause(Date.now());
    /* Koda's own time: only while nothing is open and Koda is not talking. */
    room.current?.setPastimes?.(!routinePaused);
  }, [routinePaused]);
  const pastimesOn = useRef(false);
  pastimesOn.current = !routinePaused;

  const quiet = useRef(() => {});
  quiet.current = () => {
    if (busy.current || idea || acting.current || document.hidden) return;
    const now = Date.now();
    const canSuggest = !lastIdeaAt.current || now - lastIdeaAt.current >= IDEA_GAP_MS;
    if (!canSuggest && !routines.current?.ready(now)) return;
    const memory = visitMemory();
    const context = suggestContext({ learner, likes: likes.current, memory, goals: goals.current });
    const next = canSuggest && suggest(context, homeOffers({ plan: Boolean(onPlanStep), outside: Boolean(onOutside) }));
    if (!next) {
      const routine = routines.current?.take(context);
      if (routine) room.current?.startRoutine?.(routine);
      return;
    }
    const show = () => {
      if (busy.current || visit.current?.learner !== learner) return;
      if (next.need === "encouragement" && studyGateNow().closed) return;
      persistMemory(remember(memory, next));
      setIdea(next);
    };
    lastIdeaAt.current = Date.now();
    /* Koda acts it out first (to the desk, a stretch, a cheer), then says it. */
    const steps = actFor(next, homePlaceOf);
    if (!room.current || !steps.length) return show();
    acting.current = true;
    void Promise.race([room.current.act(steps), new Promise((done) => setTimeout(done, ACT_MAX_MS))]).then(() => {
      acting.current = false;
      show();
    });
  };
  useEffect(() => {
    const first = setTimeout(() => quiet.current(), FIRST_IDEA_MS);
    return () => {
      clearTimeout(first);
      visit.current = null;
      lastIdeaAt.current = 0;
    };
  }, [learner]);
  useEffect(() => {
    if (!idea) return;
    const away = setTimeout(() => setIdea(null), IDEA_SECONDS * 1000);
    return () => clearTimeout(away);
  }, [idea]);
  const takeIdea = (s: Suggestion) => {
    setIdea(null);
    persistMemory(took(visitMemory(), s, localDayOf(new Date())));
    /* A rest or bed is a break: study minutes count again from here. */
    if (s.offer === "play" || s.offer === "bed") markBreak(learner, SessionTimeAPI.spentToday(learner));
    if (s.offer === "outside") askWhere();
    else if (s.offer === "library") void goOutside("library");
    else go(s.offer as SpotId | "plan");
  };
  const notNow = (s: Suggestion) => {
    setIdea(null);
    persistMemory(decline(visitMemory(), s.need, Date.now(), s.offer, localDayOf(new Date())));
    room.current?.pose("listening");
  };
  /** What Koda says, in the child's language. */
  const ideaText = (s: Suggestion): string => {
    const v = s.values;
    if (s.need === "encouragement") {
      const line = companionLine({ kind: v.kind, band: v.band, ref: v.ref, count: v.count },
        ref => lessonTitle?.(ref), n => formatNumber(n, language), localDayOf(new Date()));
      return t(line.key, line.values);
    }
    if (s.need === "fun") return t(`world.home.idea.${s.offer}`);
    if (s.need === "timesUp") return v.hour ? t("world.home.suggest.timesUp", { hour: hourLabel(Number(v.hour)) }) : t("world.home.suggest.timesUpTomorrow");
    if (s.need === "interest") return t("world.home.suggest.interest", { topic: t(`topics.name.${v.topic}`) });
    const num = (x: string | undefined) => formatNumber(Number(x ?? 0), language);
    const k = (key: string, vars?: Record<string, string | number>) => t(`world.home.suggest.${key}`, vars);
    /* The reason, when Koda knows it; else the plain line. */
    switch (s.need) {
      case "fixMistakes":
        if (v.when) return v.about ? k("fixMistakesAbout", { about: v.about, when: k(`when.${v.when}`) }) : k("fixMistakesWhen", { when: k(`when.${v.when}`) });
        break;
      case "goalNear":
        return v.goal === "days" ? k("goalDays", { need: num(v.need), coins: num(v.coins) }) : k("goalPlan", { count: Number(v.n), coins: num(v.coins) });
      case "rest":
        if (v.n) return k("restFor", { n: num(v.n) });
        break;
      case "finishSoon":
        if (v.steps) return k("finishSoonSteps", { count: Number(v.steps), n: num(v.n) });
        break;
      case "studyTime":
        if (v.steps && v.minutes) return k("studyTimePlan", { count: Number(v.steps), minutes: num(v.minutes) });
        break;
    }
    return k(s.need, v.n ? { n: num(v.n) } : v);
  };

  /* The whole room comes back into view when a panel closes. */
  useEffect(() => {
    if (!open) room.current?.look(null);
  }, [open]);

  const appPanel = (key: AppPanelKey) => panels?.find((p) => `app:${p.id}` === key);
  const panelTitle = (id: SpotId | "plan" | "shop" | "things" | "online" | AppPanelKey) =>
    isAppPanel(id) ? appPanel(id)?.title ?? "" : id === "plan" ? t("world.home.plan") : id === "shop" ? t("world.home.shop.title") : id === "things" ? t("world.home.things.title") : id === "online" ? t("friends.onlineFriends.title") : t(spotById(id).title ?? spotById(id).label);
  const panel = (id: SpotId | "plan" | "shop" | "things" | "online" | AppPanelKey) => {
    if (isAppPanel(id)) return appPanel(id)?.render(closePanel) ?? null;
    switch (id) {
      case "online":
        return online ? <OnlineFriends view={{ ...online, friends: online.friends.filter((friend) => !friend.away) }} onVisit={onVisit} /> : null;
      case "shop":
        return (
          <FurnitureShopPanel
            pieces={furnitureForSale()}
            startItem={shopTarget}
            goalId={roomRewards.goal?.id}
            onGoal={roomRewards.choose}
            sets={FURNITURE_SETS.map((set) => ({ id: set, label: t(`world.home.sets.${set}`) }))}
            startSet={shopSet.current}
            onSet={(set) => (shopSet.current = set)}
            balance={roomRewards.balance}
            onTry={tryPiece}
            onBuy={(id) => buyPiece(id)}
            onPlace={(id) => {
              setOpen(null);
              bringIn(id.split("|")[1]);
            }}
          />
        );
      case "plan":
        return onPlanStep ? <PlanPanel onClose={closePanel} onStep={onPlanStep} onOpenHome={() => onOpenPlan?.()} /> : null;
      case "wardrobe":
        return null; // The dressing room uses the whole screen.
      case "characters":
        return <CharactersPanel />;
      case "play":
        return <PlayPanel learner={learner} onDressUp={dressAccess ? () => setDressFromPlay(true) : undefined} initialDance={dance} onShopItem={showItem} onPose={(p) => room.current?.pose(p)} onDance={(m) => room.current?.dance(m)}
          onPlan={onPlanStep ? () => go("plan") : undefined}
          /* A whole dance is a real break: study minutes count again from here. */
          onBreak={() => markBreak(learner, SessionTimeAPI.spentToday(learner))} />;
      case "focus":
        return <FocusPanel learner={learner} onStudy={(on) => room.current?.study(on)} onRead={onRead} />;
      case "box":
        return <BoxPanel stored={storedPieces(layout, learner).map((id) => ({ id, label: pieceName(id), picture: <PieceThumb id={id} size={64} /> }))} onTake={(id) => startArranging(id)}
          shopLabel={shopOn ? t("world.home.shop.menu") : undefined} onShop={() => { setShopTarget(undefined); setOpen("shop"); }} />;
      case "things": {
        const inRoom = new Set(Object.values(layout));
        return <ThingsPanel onPick={(id) => startArranging(id)} things={ownedPieces(learner).map((id) => {
          const [kind, style] = id.split(":");
          const set = style ?? "starter";
          return { id, label: pieceName(id), kind, kindLabel: t(`world.home.things.kind.${kind}`), set, setLabel: t(`world.home.sets.${set}`),
            inRoom: inRoom.has(id), picture: (size: number) => <PieceThumb id={id} size={size} /> };
        })} />;
      }
      case "bed":
        return <BedPanel onSleep={(on) => room.current?.sleep(on)} />;
    }
  };

  /** Koda is saying something in a bubble at the top. */
  const talking = Boolean(tryingShown.mounted || slowShown.mounted || (!pauseSuggestions && (unlocked || ideaShown.mounted)));

  const still = <div className="grid h-full place-items-center"><div className="h-full max-h-80 w-40"><KodaFullBody avatar={avatar} outfit={outfit} /></div></div>;

  return (
    <WorldScreen
      title={title ?? t("world.home.title")}
      hideTitle
      backLabel={backLabel ?? t("world.home.back")}
      onBack={onBack || open || arranging || trying ? () => (trying ? stopTrying() : arranging ? stopArranging() : open ? setOpen(null) : onBack?.()) : undefined}
      lead={status?.((id) => {
        setIdea(null);
        setOpen(`app:${id}`);
      })}
      tint="#f5f3ff"
      testId="koda-home"
      action={<>
        {onPlainView && (
          <UIButton variant="secondary" size="sm" className="koda-glass rounded-full" icon={<LayoutList aria-hidden />} aria-label={t("world.home.plainView")} onClick={onPlainView}>
            <span className="hidden sm:inline">{t("world.home.plainView")}</span>
          </UIButton>
        )}
        {onOutside && (
          <UIButton variant="secondary" size="sm" className="koda-glass rounded-full" icon={<DoorOpen aria-hidden />} aria-label={t("world.home.outside")} onClick={askWhere}>
            <span className="hidden sm:inline">{t("world.home.outside")}</span>
          </UIButton>
        )}
      </>}
    >
      {(leave) => {
        fade.current = leave;
        return (
          <WorldPlanProvider completedLevels={onPlanStep ? completedLevels : undefined}>
            <div className="relative min-h-0 flex-1">
              {notice}
              {/* Under the header, so the bar still fits a 390px phone. */}
              {!talking && !choosing && <GlassStatusRow
                left={onlineNow > 0 && !open && (
                  <GlassOnlineChip testId="room-online" text={t("world.home.friendsOnline", { count: onlineNow })}
                    onClick={() => { setIdea(null); setOpen("online"); }} />
                )}
                right={phase === "night" && !open && !arranging && !trying && (
                  <GlassFoldingNotice id="rest" icon={<Moon />} text={t("world.city.time.rest")} />
                )} />}
              <World3D
                build={buildHomeRoom}
                paused={dressing}
                onSlow={onPlainView ? askSlow : undefined}
                label={title ?? t("world.home.title")}
                outfit={outfit}
                speech={talking || choosing || open || arranging ? null : runSpeech}
                fallback={still} loading={<WorldLoading />}
                onReady={(handle) => {
                  const first = room.current === null;
                  room.current = handle;
                  handle.onDoor = doorSound;
                  handle.setPhase?.(phaseNow.current);
                  bindRun(handle);
                  handle.onQuiet = () => quiet.current();
                  handle.setPastimes?.(pastimesOn.current);
                  handle.onDragStart = (piece) => dragRef.current.start(piece);
                  handle.onDrop = (piece, slot) => dragRef.current.drop(piece, slot);
                  void handle.setLayout(layoutNow.current);
                  handle.arrange(arranging);
                  if (first && fromOutside && !open) void handle.comeIn();
                  else handle.standAt(where.current);
                  if (open && !isAppPanel(open)) handle.look(open === "plan" ? "focus" : open === "shop" || open === "things" ? "box" : open === "online" ? null : open);
                }}
                onPick={(id) => {
                  /* A tap on Koda: run, or walk again; only while the rabbit button is there to show it. */
                  if (id === "koda") {
                    if (!choosing && !open && !arranging && !trying) toggleRun();
                    return;
                  }
                  if (arranging) {
                    /* Arranging: a piece to move, then a glowing place for it. */
                    let slot = id.startsWith("slot:") ? id.slice("slot:".length) : null;
                    if (id.startsWith("piece:")) {
                      const piece = id.slice("piece:".length);
                      /* A piece standing in a glowing place: swap with it, rather than choose it. */
                      const there = slotOf(layoutNow.current, piece);
                      if (!chosen || chosen === piece || !there || !places.includes(there)) return choose(chosen === piece ? null : piece);
                      slot = there;
                    }
                    if (slot && chosen) {
                      const out = moveTo(layoutNow.current, chosen, slot, HOME_PIECE_BY_ID, HOME_SLOT_BY_ID);
                      if (out) applyLayout(out.layout);
                      return;
                    }
                    return choose(null);
                  }
                  if (id === "door") return askWhere();
                  /* Koda is off to where the child tapped: whatever was open closes. */
                  if (id === "ground") {
                    setUnlocked(null);
                    setIdea(null);
                    return setOpen(null);
                  }
                  /* A second bed (spot:bed#bed:khmer): Koda goes to that one. */
                  const [base] = id.split("#");
                  if (base !== id) room.current?.prefer(id);
                  const spot = HOME_SPOTS.find((s) => `spot:${s.id}` === base);
                  if (spot?.title) go(spot.id);
                  else if (spot) {
                    /* Nothing to open there (the shelf): Koda walks over for a look. */
                    setUnlocked(null);
                    setIdea(null);
                    setOpen(null);
                    where.current = spot.id;
                    void room.current?.walkTo(spot.id);
                  }
                }}
              />
              {!choosing && !open && !arranging && !trying && (
                <ZoomButtons onZoom={(f) => room.current?.zoom(f)} inLabel={t("world.city.zoomIn")} outLabel={t("world.city.zoomOut")}>{runButton}</ZoomButtons>
              )}
              {!choosing && !open && !arranging && !trying && (
                <RoomMenu
                  withPlan={Boolean(onPlanStep)}
                  shopOn={shopOn}
                  stored={storedPieces(layout, learner)}
                  places={appPlaces}
                  /* Admin → System → Koda World: the owner looks at the furniture sets before they go in the Shop. Nothing is saved. */
                  previewSets={furniturePreview ? (["starter", ...FURNITURE_SETS] as const).map((set) => ({ id: `set:${set}`, label: t(`world.home.sets.${set}`) })) : undefined}
                  onPick={(id) => {
                    if (id.startsWith("set:")) {
                      const set = id.slice("set:".length) as FurnitureSet | "starter";
                      void room.current?.setLayout(set === "starter" ? layoutNow.current : layoutInSet(layoutNow.current, set), { animate: true });
                    } else if (id === "arrange") startArranging();
                    else if (id === "shop") {
                      setIdea(null);
                      setShopTarget(undefined);
                      setOpen("shop");
                    }
                    else if (id.startsWith("place:")) onPlace?.(id.slice("place:".length));
                    /* My things: everything the child has, the toy box first. */
                    else if (id === "things") {
                      setIdea(null);
                      setOpen("things");
                      room.current?.look("box");
                    }
                    else go(id as SpotId | "plan");
                  }} />
              )}
            </div>


            {arrangeShown.mounted && (
              <ArrangeBar leaving={arrangeShown.leaving}
                hint={dragging ? t("world.home.arrange.letGo") : !chosen ? t("world.home.arrange.pickPiece") : places.length ? t("world.home.arrange.moving", { name: pieceName(chosen) }) : t("world.home.arrange.noPlace")}
                pieces={Object.values(layout).map((id) => ({ id, label: pieceName(id), picture: <PieceThumb id={id} /> }))}
                piecesLabel={t("world.home.arrange.inRoom")}
                stored={storedPieces(layout, learner).map((id) => ({ id, label: pieceName(id), picture: <PieceThumb id={id} /> }))}
                storedLabel={t("world.home.arrange.stored")}
                chosen={chosen}
                onChoose={(id) => choose(chosen === id ? null : id)}
                putAwayLabel={t("world.home.arrange.putAway")}
                onPutAway={chosen && putAway(layout, chosen, HOME_PIECE_BY_ID) ? () => applyLayout(putAway(layoutNow.current, chosen, HOME_PIECE_BY_ID)!) : undefined}
                undoLabel={t("world.home.arrange.undo")}
                onUndo={moves > 0 ? undoMove : undefined}
                resetLabel={t("world.home.arrange.reset")}
                otherLabel={t("world.home.arrange.other")}
                onReset={moves > 1 ? resetMoves : undefined}
                doneLabel={t("world.home.arrange.done")}
                onDone={stopArranging} />
            )}

            {tryingShown.mounted && trying && (
              (() => {
                const price = ShopAPI.current().items.find((it) => `${it.id}|${it.value}` === trying.id)?.price ?? 0;
                const need = price - roomRewards.balance;
                const title = tryNote ?? (need > 0
                  ? `${t("world.home.shop.trying", { name: pieceName(trying.piece) })} ${t("shop.needMore", { count: formatNumber(need) })}`
                  : t("world.home.shop.trying", { name: pieceName(trying.piece) }));
                return (
                  <GlassBubble leaving={tryingShown.leaving} title={title} actions={[
                    ...(need > 0 ? [] : [{ label: t("world.home.shop.buy", { price: formatNumber(price) }), primary: true, onClick: () => {
                      void buyPiece(trying.id).then((why) => why && setTryNote(why));
                    } }]),
                    { label: need > 0 ? t("world.home.shop.back") : t("world.home.shop.notNow"), primary: need > 0, onClick: () => stopTrying() },
                  ]} />
                );
              })()
            )}

            {slowShown.mounted && (
              <GlassBubble leaving={slowShown.leaving} title={t("world.home.slow")} actions={[
                { label: t("world.home.plainView"), primary: true, onClick: () => {
                  closeSlow();
                  onPlainView?.();
                } },
                { label: t("world.home.stay"), onClick: () => closeSlow() },
              ]} />
            )}

            {unlocked && !closed && !pauseSuggestions && !open && !choosing && !arranging && !slowShown.mounted && (
              <GlassBubble title={t("roomGoal.unlocked", { game: t(`world.dance.style.${unlocked}`) })} actions={[
                { label: t("roomGoal.danceNow"), primary: true, onClick: () => {
                  setUnlocked(null);
                  if (studyGateNow().closed) return;
                  go("play", unlocked);
                } },
                { label: t("world.home.idea.notNow"), onClick: () => setUnlocked(null) },
              ]} />
            )}

            {!unlocked && !pauseSuggestions && ideaShown.mounted && !slowShown.mounted && !open && !choosing && !arranging && (
              <GlassBubble leaving={ideaShown.leaving} title={ideaText(ideaShown.mounted)} actions={ideaShown.mounted.need === "encouragement" ? [
                { label: t("companion.thanks"), primary: true, onClick: () => setIdea(null) },
              ] : [
                { label: t("world.home.idea.yes"), primary: true, onClick: () => takeIdea(ideaShown.mounted!) },
                { label: t("world.home.idea.notNow"), onClick: () => notNow(ideaShown.mounted!) },
              ]} />
            )}

            {whereTo.mounted && (
              <ChoiceBubble leaving={whereTo.leaving} title={t("world.city.whereTo")} closeLabel={t("world.city.notNow")} choices={placeChoices(t, "home")} onPick={(id) => void goOutside(id)} onClose={() => {
                /* Not going out: the view glides back to the whole room. */
                setChoosing(false);
                room.current?.look(null);
              }}
                footer={<GlassButton wide onClick={() => void goOutside()} className="mt-1.5">{t("world.city.justWalk")}</GlassButton>} />
            )}

            {dressing && <WardrobePanel learner={learner} onShop={onShop}
              onClose={open === "play" ? () => setDressFromPlay(false) : closePanel} />}
            {!dressing && shown.mounted && shown.mounted !== "wardrobe" && (
              /* A glass pop-up over the room (never a full-width sheet): Koda and the room stay in view round it. */
              <GlassPanel leaving={shown.leaving} title={panelTitle(shown.mounted)} badge={roomBadge(shown.mounted)} closeLabel={t("world.home.close")} onClose={closePanel}>
                {panel(shown.mounted)}
              </GlassPanel>
            )}
          </WorldPlanProvider>
        );
      }}
    </WorldScreen>
  );
}

