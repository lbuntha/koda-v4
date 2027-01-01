import { useCityProgram } from "./program/useCityProgram";
import { GrowthAtDoor, MyCity } from "./program/MyCity";
import { CityControls } from "./program/CityControls";
import { VisitLesson } from "./program/VisitLesson";
import { citySoundNow } from "../../lib/citySounds";
import { playGrowth } from "./program/growthSounds";
import { ownHouseOf } from "../house/ownHouse";
import { objectSounds } from "../../skills/kit/world3d/sound/objectSounds";
import { PlanPanel, WorldPlanProvider, useWorldPlan } from "../panels/PlanPanel";
import { wayArrow } from "../../skills/kit/world3d/guide/way";
import { WayPin } from "../../skills/kit/world3d/guide/WayPin";
import { WayOfferView, type WayPlaces } from "../../skills/kit/world3d/guide/WayChoices";
import { useWayOffer } from "../../skills/kit/world3d/guide/useWayOffer";
import { FREE_WALKS, SOONER_MS, wayHelpFor } from "../way/wayHelp";
import { useWayWords } from "../way/useWayWords";
import { offerPlaces, nextLesson } from "../way/wayPlaces";
import { PlacePicture } from "./PlacePicture";
import type { PlanStep } from "../../lib/todayPlan";
import { GlassPanel } from "../../skills/kit/world3d/ui/GlassPanel";
import { GLASS_TEXT, glassTile } from "../../skills/kit/world3d/ui/glass";
import { useRunMode } from "../../skills/kit/world3d/ui/useRunMode";
import { useWornItem } from "../../lib/shop";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DoorOpen, ListChecks, MapPin, Moon, PartyPopper } from "lucide-react";
import { formatDate, useT } from "../../lib/i18n";
import { openNow, opensAt, type OpenHours } from "../../skills/kit/world3d/time/hours";
import { eventsOn, type CityEvent } from "../../skills/kit/world3d/time/events";
import { useSession } from "../../lib/sync";
import { useCityEvents } from "./useCityEvents";
import { useCityTime } from "./useCityTime";
import { GardenPractice } from "./GardenPractice";
import { PLAY_MOVES } from "../../skills/kit/world3d/objects/publicObjects";
import { cardFor, discoverCard, discoveredCards } from "./signCards";
import { pickCard, refreshCityCards, useCityCards } from "./cityCardsStore";
import type { CardPlace, CityCard } from "./studio/cityCards";
import { placeCardBadge, placeCardLabels } from "./studio/placeCardText";
import { GlassPlaceCard } from "../../skills/kit/world3d/ui/GlassPlaceCard";
import { WordPicture } from "../../puzzles/ui/WordPicture";
import { learnerAge } from "../../lib/childProfile";
import { useInterests } from "../../lib/interests";
import { SvgAsset, SvgMarkup, svgMarkupFor } from "../../assets/svg/SvgAsset";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import { OutdoorView, useOutdoors } from "../town/Outdoors";
import { ChoiceBubble } from "../../skills/kit/world3d/ui/ChoiceBubble";
import { GlassFactCard } from "../../skills/kit/world3d/ui/GlassFactCard";
import { GlassBubble } from "../../skills/kit/world3d/ui/GlassBubble";
import { supportsWebGL } from "../../skills/kit/world3d/supportsWebGL";
import { FloatingButton, ZoomButtons } from "../../skills/kit/world3d/ui/GlassMenu";
import { usePresence } from "../../skills/kit/world3d/ui/usePresence";
import { KodaFullBody } from "../../components/KodaFullBody";
import { useOutfit } from "../useOutfit";
import { WorldScreen } from "../WorldScreen";
import { useWorldNews } from "../news/useWorldNews";
import type { NewsOpeners } from "../../components/useNews";
import { WorldLoading } from "../WorldLoading";
import { LevelSteps, levelOf } from "../../components/learn/LevelSteps";
import { UIUnitPicture } from "../../components/ui/UIUnitPicture";
import { getCourseLessons } from "../../curriculum";
import { buildCity, type CityHandle } from "./cityScene";
import { CITY_PLACES, placeById, visitablePlaces, type CityPlaceId, type PlaceOpens } from "./places";
import { CityMap } from "./CityMap";
import { useCityFriends } from "./useCityFriends";
import { newDay } from "./residents";
import { useWalkAround } from "./useWalkAround";
import { citySpots, visitSpot } from "./citySpots";
import { useMotionOK } from "../../skills/kit/motion";
import type { Speech3D } from "../../skills/kit/world3d/effects/speech";
import { useGreeting } from "../company/useGreeting";
import { cityVisitors, type OnlinePresenceView } from "../../lib/presence/useOnlinePresence";
import type { CityActivity } from "../../lib/presence/types";
import { OnlineFriends } from "../../components/friends/OnlineFriends";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { GlassFoldingNotice } from "../../skills/kit/world3d/ui/GlassFoldingNotice";
import { GlassNextCard } from "../../skills/kit/world3d/ui/GlassNextCard";
import { GlassOnlineChip } from "../../skills/kit/world3d/ui/GlassOnlineChip";
import { GlassStatusRow } from "../../skills/kit/world3d/ui/GlassStatusRow";
import type { DayPhase } from "../../skills/kit/world3d/time/clock";
import { languageFor, textFor, useContentLanguages } from "../../lib/contentLanguages";

interface CityOnlinePresence extends OnlinePresenceView {
  publish(activity: CityActivity): void;
  alreadyOffered(id: string): boolean;
  dismiss(id: string): void;
}

/**
 * Koda City: walk Koda through the city. Tap a building, a spot on the
 * ground, or think where to go (the round button): Koda walks there along the
 * paths, round everyone on the way. Standing by a door or gate, Koda asks
 * "Go in?"; the child decides. Without WebGL, picking a place asks at once.
 * Built from the 3D kit's tools (bubbles, menu, zoom, nearby): the page only
 * brings the city's places and words.
 */
export function KodaCityPage({ learner = "", from, to, back, onBackSeen, onBack, onOpen, completedLevels, onPlanStep, online, onStudy, onVisit, news: newsOpeners }: {
  /** Where a new skill, book or puzzle opens; given, Koda tells the child what is new. */
  news?: NewsOpeners;
  /** Go to a friend's house, from the list of friends online. */
  onVisit?(friend: { id: string; name: string }): void;
  /** Just back from a plan step started here: its door opens the plan, showing what counted (SC3-03). */
  back?: { place: CityPlaceId; step: PlanStep };
  onBackSeen?(): void;
  completedLevels?: Record<number, number>;
  /** `place`: the door or hall it was chosen at, so the lesson can close back there. */
  onPlanStep?(step: PlanStep, place: CityPlaceId): void;
  online?: CityOnlinePresence;
  onStudy?(): void;
  learner?: string;
  /** The place Koda just came out of (back from it). */
  from?: CityPlaceId;
  /** Where the child chose to go before coming out: Koda walks there first. */
  to?: CityPlaceId;
  onBack(): void;
  onOpen(opens: PlaceOpens, destination: CityPlaceId): void;
}) {
  const { t, language } = useT();
  const avatar = useKodaAvatar();
  const outfit = useOutfit(learner, avatar);
  const scooter = useWornItem(learner, "ride")?.value;
  const { bindRun, runButton, rideButton, toggleRun, runSpeech } = useRunMode(scooter);
  const city = useRef<CityHandle | null>(null);
  useEffect(() => {
    const wake = () => {
      if (city.current) objectSounds.unlock();
    };
    window.addEventListener("pointerup", wake, true);
    window.addEventListener("keydown", wake, true);
    return () => {
      window.removeEventListener("pointerup", wake, true);
      window.removeEventListener("keydown", wake, true);
    };
  }, []);
  const demo = useCityFriends(online?.enabled ? "" : learner);
  const friends = useMemo(() => online?.enabled ? cityVisitors(online.friends) : demo.friends, [online?.enabled, online?.friends, demo.friends]);
  const publish = useCallback((activity: CityActivity) => {
    if (online?.enabled) return online.publish(activity);
    // The synthetic M1 demo uses its original two-place protocol.
    demo.publish(activity.state === "idle" || activity.place === "school" || activity.place === "shop"
      ? activity : { state: "idle" });
  }, [online?.enabled, online?.publish, demo.publish]);
  /** One world with My house: nothing to fade in. */
  const shared = Boolean(useOutdoors());
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const friendLabel = t("world.city.friend");
  /** Koda and a friend are saying hello: the "Go in?" card waits until they have. */
  const [meeting, setMeeting] = useState(false);
  const greeting = useGreeting(setMeeting);
  const roster = useRef({ friends, label: friendLabel, greeting });
  roster.current = { friends, label: friendLabel, greeting };
  useEffect(() => {
    city.current?.setFriends(friends, friendLabel, greeting);
  }, [friends, friendLabel, greeting]);
  /** Each walk or choice is a trip; an older trip's answer is ignored. */
  const trip = useRef(0);
  /** The screen's fade out, then go on: set by WorldScreen. */
  const fade = useRef<(then: () => void) => void>((then) => then());

  const [going, setGoing] = useState<CityPlaceId | null>(null);
  /** Koda set off by itself: the way is shown, but no words. */
  const [byItself, setByItself] = useState(false);
  /** For the pictures that show where to go: the trip now, the place the child turned away from, and walks just for fun since the last lesson. */
  const way = useRef({ to: null as CityPlaceId | null, left: null as CityPlaceId | null, walks: 0 });
  const turnAway = (next: CityPlaceId | null) => {
    const w = way.current;
    if (w.to && w.to !== next) w.left = w.to;
    if (w.left === next) w.left = null;
    w.to = next;
  };
  /** The door Koda is standing by, asking "Go in?". */
  const [at, setAt] = useState<CityPlaceId | null>(null);
  const [planPlace, setPlanPlace] = useState<CityPlaceId | null>(back?.place ?? null);
  const [backStep] = useState(back?.step);
  // Shown once: the next visit to the City starts plain.
  useEffect(() => { if (back) onBackSeen?.(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [travel, setTravel] = useState<CityHandle["travel"]>();
  const [arrival, setArrival] = useState<CityPlaceId | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const invalidate = () => setRevision(n => n + 1);
    invalidate();
    window.addEventListener("online", invalidate);
    document.addEventListener("visibilitychange", invalidate);
    return () => {
      window.removeEventListener("online", invalidate);
      document.removeEventListener("visibilitychange", invalidate);
    };
  }, [online?.connection, learner]);
  const missionsOpen = planPlace !== null;
  const closeMissions = () => {
    if (planPlace) publish({ state: "arrived", place: arrival ?? planPlace });
    setArrival(null);
    setPlanPlace(null);
  };
  const [panel, setPanel] = useState("");
  const closePanel = () => setPanel("");
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [presentedNudge, setPresentedNudge] = useState<string>();
  const [entering, setEntering] = useState(false);
  /** SC4-01: Koda is sitting on a bench. Rest counts for nothing: no coins and no minutes. */
  const [resting, setResting] = useState(false);
  /** SC4-02: the sign card Koda is reading. Reading leaves only a private mark on this device. */
  /** SC4-03: practising at a flower bed. Practice only: nothing is paid or counted. */
  const [practising, setPractising] = useState(false);
  /** SC4-04: Koda is at a playground (its pick id). Fun only. */
  const [playground, setPlayground] = useState<string | null>(null);
  const [reading, setReading] = useState<{ card: CityCard; fresh: boolean; found: number } | null>(null);
  /** Koda has stopped to think where to go. */
  const [wondering, setWondering] = useState(false);
  const thinking = usePresence(wondering);
  const asking = usePresence(entering ? null : at);

  /* Standing by a door: ask. Walked away: the bubble goes. "Not now" holds until Koda leaves. */
  const dismissed = useRef<CityPlaceId | null>(null);
  const onNear = useRef<(id: CityPlaceId | null) => void>(() => {});
  onNear.current = (id) => {
    if (!id) {
      dismissed.current = null;
      setAt(null);
    } else if (id !== dismissed.current && !wondering && !missionsOpen && !friendsOpen && !panel) {
      setAt(id);
      if (!going && !entering) publish({ state: "arrived", place: id });
    }
  };
  /* SC10-01: the City tells the time of day (phone clock); night adds a quiet "rest soon". */
  const [phase, setPhase] = useState<DayPhase | null>(null);
  /* SC10-03: today's holidays and events for this child's country (rule-based, offline). */
  const session = useSession();
  const country = session?.country;
  /* SC12a: City Studio cards, kept offline; picked by place, the child's age and interests. */
  const cards = useCityCards();
  const age = learnerAge(session, learner);
  const interests = useInterests(learner);
  useEffect(() => { void refreshCityCards(); }, []);
  const signTotal = cards.filter((c) => c.place === "signs").length;
  const { rules, funHours } = useCityTime();
  const program = useCityProgram(learner, language, rules);
  const { today } = program;
  const active = program.visits.find(v => v.active && program.met[v.visit.id] !== today);
  const selected = program.visits.find(v => panel === "visit:" + v.visit.id);
  useEffect(() => {
    if (panel.startsWith("visit:") && !selected?.active) setPanel("");
  }, [panel, selected]);
  const table = useCityEvents();
  const languages = useContentLanguages();
  const events = useMemo(() => eventsOn(today, country, table), [today, country, table]);
  const eventKey = events.map((e) => e.id).join(",");
  const [festival, setFestival] = useState<CityEvent | null>(null);
  /* Read at visit time through a ref, so a new admin hour applies without rebuilding the City. */
  const funNow = useRef(funHours);
  funNow.current = funHours;
  const ruleKey = `${rules.morning},${rules.day},${rules.evening},${rules.night}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- eventKey and ruleKey stand for events and rules
  const build = useMemo(() => buildCity({ from, to, residentSeed: newDay(), ownHouse: ownHouseOf(learner), sounds: objectSounds, onNear: (id) => onNear.current(id), onPhase: (p) => setPhase(p), events, rules, isOpen: (place) => !placeById(place)?.hours || openNow(funNow.current, new Date()) }), [from, to, eventKey, ruleKey]);
  /* A fun place keeps the admin's hours; a learning place has none and never closes. */
  const hoursOf = (place: { hours?: OpenHours }) => (place.hours ? funHours : undefined);

  const stop = () => {
    trip.current += 1;
    turnAway(null);
    setResting(false);
    setReading(null);
    setPractising(false);
    setPlayground(null);
    publish({ state: "idle" });
    setGoing(null);
    setAt(null);
    setEntering(false);
  };

  /* Walk up to a place and stop by its door. */
  const go = useCallback(async (id: CityPlaceId, alone = false) => {
    const mine = ++trip.current;
    turnAway(alone ? null : id);
    setByItself(alone);
    setWondering(false);
    setGoing(id);
    setAt(null);
    setEntering(false);
    dismissed.current = null;
    publish({ state: "walking", place: id });
    const result = city.current ? await city.current.walkTo(id) : "there";
    if (!mounted.current || mine !== trip.current) return false;
    way.current.to = null;
    setGoing(null);
    if (result === "changed") {
      setAt(null);
      publish({ state: "idle" });
      return false;
    }
    setAt(id);
    publish({ state: "arrived", place: id });
    return true;
  }, [publish]);

  /* The child decided: in Koda goes, then the place's page opens. */
  const goIn = useCallback(async (id: CityPlaceId, study = false) => {
    const place = placeById(id);
    if (place.opens.kind === "soon") return;
    /* SC10-02: a fun place closed for the night stays shut; learning places have no hours. */
    if (!openNow(hoursOf(place), new Date())) return;
    if (place.opens.kind === "missions" && onPlanStep) {
      dismissed.current = id;
      stop();
      /* City Hall only opens the plan: Koda stays outside, so friends see them waiting there. */
      publish({ state: "arrived", place: id });
      setPlanPlace(id);
      return;
    }
    const mine = ++trip.current;
    setEntering(true);
    const result = city.current ? await city.current.goIn(id) : "in";
    if (!mounted.current) return;
    if (mine !== trip.current || result === "changed") return setEntering(false);
    publish({ state: "entered", place: id });
    fade.current(() => {
      onOpen(place.opens, id);
      if (study) onStudy?.();
    });
  }, [onOpen, onPlanStep, onStudy, publish]);

  const respondToNudge = async (id: string, study: boolean) => {
    online?.dismiss(id);
    setPresentedNudge(undefined);
    if (study && await go("school")) await goIn("school", true);
  };

  const wonder = () => {
    stop();
    setWondering(true);
    city.current?.wonder();
  };

  /* Chose a place before coming out: once Koda is outside, off Koda goes. */
  const started = useRef(false);
  const programRef = useRef(program);
  programRef.current = program;
  const updateScene = useCallback((handle: CityHandle) => {
    const data = programRef.current;
    for (const g of data.growth) {
      handle.showGrowth?.(g.id, g.stage, g.growingTonight);
      handle.showThirst?.(g.id, g.thirsty);
    }
    const guest = data.visits.find(v => v.active && data.met[v.visit.id] !== data.today);
    handle.showVisit?.(guest?.visit.place, guest?.visit.kind);
    playGrowth(learner, data, objectSounds);
  }, [learner]);
  useEffect(() => { if (city.current) updateScene(city.current); }, [program, updateScene]);
  const ready = useCallback((handle: CityHandle) => {
    city.current = handle;
    objectSounds.choose((id) => citySoundNow(learner, id));
    updateScene(handle);
    setTravel(handle.travel);
    handle.setFriends(roster.current.friends, roster.current.label, roster.current.greeting);
    bindRun(handle);
    if (started.current) return;
    started.current = true;
    /* Nowhere chosen: Koda waits, and the pictures ask the child first. */
    if (!to) return;
    void handle.arrived.then(() => {
      if (trip.current === 0) void go(to);
    });
  }, [bindRun, go, learner, to, updateScene]);
  useEffect(() => {
    /* No 3D (old phone): the chosen place asks at once. With 3D, Koda walks there first and the scene asks. */
    if (to && !city.current && !supportsWebGL()) setAt((now) => now ?? to);
  }, [to]);

  const still = <div className="grid h-full place-items-center"><div className="h-full max-h-80 w-40"><KodaFullBody avatar={avatar} outfit={outfit} /></div></div>;
  const here = asking.mounted ? placeById(asking.mounted) : null;
  // Keep a bubble on Koda's head ("Go in?", resting, a sign, the playground) while the camera settles.
  const [head, setHead] = useState<number | null>(null);
  const overKoda = Boolean(here || resting || reading || playground);
  useEffect(() => {
    if (!overKoda) {
      setHead(null);
      return;
    }
    let frame = 0;
    const follow = () => {
      const next = city.current?.kodaHead?.() ?? null;
      setHead((was) => (next === null || was === null ? next : Math.abs(next - was) > 0.004 ? next : was));
      frame = requestAnimationFrame(follow);
    };
    // A resized canvas changes the projection even if the actor stays still.
    const resize = () => {
      cancelAnimationFrame(frame);
      follow();
    };
    window.addEventListener("resize", resize);
    follow();
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(frame);
    };
  }, [overKoda]);
  /* The trail ends just above the head; never so high the bubble leaves the top of the screen. */
  const bubbleBottom = head === null ? "max(4.5rem, 15%)" : `max(4.5rem, min(calc(${((1 - head) * 100).toFixed(1)}% + 0.5rem), calc(100% - 19rem - env(safe-area-inset-top))))`;
  const soon = here?.opens.kind === "soon";
  /* SC10-02: a fun place after hours says when it opens; read on every render, and a phase change re-renders. */
  const hereHours = here ? hoursOf(here) : undefined;
  const closedAt = hereHours && !soon && !openNow(hereHours, new Date()) ? opensAt(hereHours, new Date()) : null;
  /* SC12a: one optional City Studio card at the door; never in the way of Go in, never paid. */
  const visits = useRef(0);
  const doorCard = useMemo(() => {
    if (!here) return null;
    visits.current += 1;
    return pickCard(cards, { place: here.id as CardPlace, age, interests: interests ?? [], seen: discoveredCards(learner), slot: visits.current });
    // One pick per arrival at a door, not one per render.
  }, [here?.id, cards]);
  useEffect(() => { if (doorCard) discoverCard(learner, doorCard.id); }, [doorCard, learner]);
  const growthHere = program.growth.find(g => g.id === here?.id);
  const hidePlaces = Boolean(panel) || missionsOpen || friendsOpen || practising || Boolean(reading || resting || playground || festival);
  const focusOpen = hidePlaces || Boolean(here || thinking.mounted);
  const canShowNudge = onStudy && online?.enabled && !focusOpen && !going && !entering;
  const nudge = canShowNudge && online.friends.find((friend) =>
    !friend.away && friend.state === "entered" && friend.place === "school"
      && (friend.id === presentedNudge || !online.alreadyOffered(friend.id))
  );
  const nudgeId = nudge ? nudge.id : undefined;
  const recordOffer = online?.dismiss;
  useEffect(() => {
    if (nudgeId === presentedNudge) return;
    if (nudgeId) recordOffer?.(nudgeId);
    setPresentedNudge(nudgeId);
  }, [nudgeId, presentedNudge, recordOffer]);
  const news = useWorldNews({
    learner, completedLevels, openers: newsOpeners, bottom: bubbleBottom,
    quiet: !(focusOpen || going || entering || meeting || nudge),
  });
  /* Left alone, Koda goes for a walk of its own; any touch gives Koda back. */
  const motionOK = useMotionOK();
  const { start: justWalk, heading, alone } = useWalkAround({
    pose: () => (motionOK && city.current?.pose()) || null,
    spots: () => citySpots(city.current?.objects ?? [], {
      isOpen: (place) => openNow(hoursOf(place), new Date()),
      visitor: active?.visit.place,
      thirsty: program.growth.filter((g) => g.thirsty).map((g) => g.id),
      friends: friends.flatMap((f) => (f.state === "walking" || f.state === "arrived" ? [f.place] : [])),
    }),
    async visit(spot) {
      if (spot.kind === "place") return void await go(spot.id, true);
      const scene = city.current;
      if (!scene) return;
      stop();
      const mine = trip.current;
      await visitSpot(scene, spot, () => mounted.current && mine === trip.current);
    },
    busy: hidePlaces || Boolean(thinking.mounted) || entering || meeting || Boolean(going || nudge || news.active),
    atDoor: Boolean(here),
  });

  /* Showing the way: standing a while, a few pictures of where to go; walking, the place's picture over its door. */
  const { words, say } = useWayWords();
  const help = wayHelpFor(age);
  const { plan, done: stepsDone } = useWorldPlan();
  const lesson = onPlanStep ? nextLesson(plan, stepsDone) : null;
  /* At the door of today's next lesson: its name, picture and level, and one tap to start it. */
  const nextStep = here && lesson?.place === here.id ? plan?.steps.find((_, i) => !stepsDone[i]) : undefined;
  const doorCourse = nextStep?.ref ? getCourseLessons().find((l) => l.ref === nextStep.ref) : undefined;
  const doorLesson = nextStep && doorCourse && completedLevels ? { step: nextStep, title: doorCourse.title, level: levelOf(doorCourse, completedLevels) } : null;
  const offer = useWayOffer<WayPlaces<CityPlaceId>>({
    pose: () => city.current?.way?.koda(),
    wait: () => (help.opens && way.current.walks >= FREE_WALKS ? SOONER_MS : help.wait),
    opens: help.opens,
    busy: focusOpen || alone || entering || meeting || Boolean(going || nudge || news.active),
    make() {
      const eye = city.current?.way;
      if (!eye) return null;
      const ids = offerPlaces({
        next: lesson?.place, left: way.current.left, here: city.current?.beside(), from: eye.koda(), count: help.places,
        places: [...visitablePlaces(), placeById("home")].filter((place) => openNow(hoursOf(place), new Date())),
      });
      const choices = ids.map((id) => ({ id, label: t(placeById(id).label), picture: <PlacePicture id={id} learner={learner} />, arrow: wayArrow(eye, id) }));
      const next = choices.find((c) => c.id === lesson?.place);
      return { first: next && lesson ? { ...next, note: t("todayPlan.title"), done: lesson.done, total: lesson.total } : undefined, choices: choices.filter((c) => c !== next) };
    },
  });
  const offering = Boolean(offer.shown);
  useEffect(() => { if (offering) say(t("world.city.whereTo")); }, [offering]); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (id: CityPlaceId) => {
    offer.close();
    if (id === lesson?.place) way.current.walks = 0;
    void go(id).then((there) => { if (there) say(t("world.way.here")); });
  };
  const walkSpeech: Speech3D | null = heading && {
    key: `walk-${heading.id}`, tone: "say",
    text: heading.kind === "place" ? t("world.city.letsGo", { place: t(placeById(heading.id).label) }) : t("world.city.letsLook"),
  };
  const onlineCount = online?.friends.filter((friend) => !friend.away).length ?? 0;
  const visitor = friends.find((friend) => friend.state !== "entered");
  const visitorStatus = visitor?.state === "walking" || visitor?.state === "arrived"
    ? t(visitor.state === "walking" ? "world.city.friendWalking" : "world.city.friendArrived", {
      place: t(placeById(visitor.place).label),
    })
    : null;

  return (
    <WorldScreen title={t("world.city.title")} hideTitle open={shared} backLabel={t("world.city.back")} onBack={panel ? closePanel : friendsOpen ? () => setFriendsOpen(false) : missionsOpen ? closeMissions : onBack} tint="#e0f2fe" testId="koda-city">
      {(leave) => {
        fade.current = leave;
        return (
          <div className="city-stage relative min-h-0 flex-1">
            <OutdoorView place="city"
              build={build}
              label={t("world.city.title")}
              outfit={outfit}
              fallback={still} loading={<WorldLoading />}
              onNear={(id) => onNear.current(id)}
              onPhase={setPhase}
              onReady={ready}
              speech={focusOpen || nudge ? null : runSpeech ?? walkSpeech}
              /* 3D gave up on this phone: ask about the chosen place straight away, as without 3D. */
              onLost={() => {
                setTravel(undefined);
                setMeeting(false);
                /* No Koda left to sit or play: close what needs the scene (a sign card or a practice can stay). */
                setResting(false);
                setPlayground(null);
                if (to) setAt((now) => now ?? to);
              }}
              onPick={(id) => {
                if (missionsOpen || friendsOpen || panel) return;
                /* A tap on Koda: run, or walk again; only while the rabbit button is there to show it. */
                if (id === "koda") {
                  if (!focusOpen) toggleRun();
                  return;
                }
                if (id.startsWith("friend:")) return city.current?.greet(id.slice(7));
                if (id === "city-guest") {
                  if (active && !focusOpen && !going) setPanel("visit:" + active.visit.id);
                  return;
                }
                setWondering(false);
                offer.close();
                /* Tapped somewhere else: the trip changes, nothing opens. */
                if (id === "ground") {
                  way.current.walks += 1;
                  return stop();
                }
                if (id.startsWith("object:")) {
                  way.current.walks += 1;
                  stop();
                  const mine = trip.current;
                  if (id.startsWith("object:playground-")) {
                    void city.current?.lookAt(id).then((there) => {
                      if (there && mounted.current && mine === trip.current) setPlayground(id);
                    });
                    return;
                  }
                  if (id.startsWith("object:garden-")) {
                    void city.current?.lookAt(id).then((there) => {
                      if (there && mounted.current && mine === trip.current) setPractising(true);
                    });
                    return;
                  }
                  const sign = /^object:sign-(\d+)$/.exec(id);
                  if (sign) {
                    void city.current?.lookAt(id).then((there) => {
                      if (!there || !mounted.current || mine !== trip.current) return;
                      const slot = Number(sign[1]);
                      const card = pickCard(cards, { place: "signs", age, interests: interests ?? [], seen: discoveredCards(learner), slot, prefer: cardFor(slot).id });
                      if (!card) return;
                      const fresh = discoverCard(learner, card.id);
                      const read = discoveredCards(learner);
                      setReading({ card, fresh, found: cards.filter((c) => c.place === "signs" && read.has(c.id)).length });
                    });
                    return;
                  }
                  void city.current?.sit(id).then((sat) => {
                    if (sat && mounted.current && mine === trip.current) setResting(true);
                  });
                  return;
                }
                const place = CITY_PLACES.find((p) => `place:${p.id}` === id);
                if (place) choose(place.id);
              }}
            />
            <p aria-live="polite" className="sr-only">{going ? t("world.city.walking") : ""}</p>
            {!focusOpen && !going && !entering && !nudge && !offering && !news.telling && !news.listing && <CityControls city={program} open={setPanel} />}
            {(panel === "growth" || panel === "book") && <MyCity city={program} book={panel === "book"}
              close={closePanel} toggle={() => setPanel(panel === "book" ? "growth" : "book")}
              go={id => { closePanel(); void go(id); }} start={id => setPanel("visit:" + id)} />}
            {selected?.active && <VisitLesson key={learner + panel + today + language}
              learner={learner} city={program} visit={selected.visit} close={closePanel} />}
            {/* SC10: one line under the header: friends on the left, the day's quiet lines on the right. */}
            {!focusOpen && !nudge && !news.telling && <GlassStatusRow
              left={online?.enabled ? (
                <GlassOnlineChip
                  live={online.connection === "ready"}
                  text={online.connection === "ready" ? t("world.home.friendsOnline", { count: onlineCount }) : t(`friends.onlineFriends.${online.connection}`)}
                  label={online.connection === "ready" ? t("friends.onlineFriends.friendsButton", { count: String(onlineCount) }) : undefined}
                  expanded={friendsOpen}
                  onClick={() => { setFriendsOpen(!friendsOpen); setWondering(false); closeMissions(); }}
                />
              ) : visitor && (
                <div role="status" className="koda-glass rounded-2xl px-3 py-2 text-sm font-semibold text-slate-800">
                  <p>{t("world.city.friendInTown")}</p>
                  {visitorStatus && <p className="text-xs font-medium">{visitorStatus}</p>}
                </div>
              )}
              right={(news.chip || events.some((e) => e.fact) || phase === "night") && <>
                {news.chip}
                {/* A holiday button opens its optional fact. */}
                {events.filter((e) => e.fact).map((e) => (
                  <GlassButton key={e.id} icon={<PartyPopper />} onClick={() => setFestival(e)}>
                    {textFor(e.name, language, languages)}
                  </GlassButton>
                ))}
                {phase === "night" && <GlassFoldingNotice id="rest" icon={<Moon />} text={t("world.city.time.rest")} />}
              </>} />}
            {festival?.fact && !missionsOpen && !friendsOpen && (
              <GlassFactCard
                bottom={bubbleBottom}
                fact={textFor(festival.fact, language, languages)}
                badge={t("world.city.time.holiday")}
                closeLabel={t("world.city.objects.close")}
                onClose={() => setFestival(null)}
                picture={<PartyPopper aria-hidden className="size-14 text-violet-600" />}
              />
            )}
            {/* Hidden under an open panel, like Places: on phones they covered the plan card. */}
            {going && !hidePlaces && !thinking.mounted && <WayPin source={() => city.current?.way} to={going} motion={motionOK}
              picture={<PlacePicture id={going} learner={learner} />} label={t("world.city.letsGo", { place: t(placeById(going).label) })}
              words={help.words && !byItself ? words : null} onWord={(w) => say(words[w])} onTap={byItself ? () => choose(going) : undefined} />}
            <WayOfferView offer={offer} title={t("world.city.whereTo")} onPick={choose} />
            {!focusOpen && !news.listing && <ZoomButtons aside={offering} onZoom={(f) => city.current?.zoom(f)} inLabel={t("world.city.zoomIn")} outLabel={t("world.city.zoomOut")}>{runButton}{rideButton}</ZoomButtons>}
            {!hidePlaces && !news.listing && <div data-world-hud className="absolute right-3 z-20" style={{ bottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
              <FloatingButton label={t("world.city.places")} icon={<MapPin className="size-6" aria-hidden />} open={wondering} onClick={() => (wondering ? setWondering(false) : wonder())} />
            </div>}
            {friendsOpen && online?.enabled && (
              <GlassPanel title={t("friends.onlineFriends.title")} closeLabel={t("world.city.notNow")} onClose={() => setFriendsOpen(false)}>
                <OnlineFriends view={online} onVisit={onVisit} />
              </GlassPanel>
            )}
            {news.view}
            {nudge && (
              <GlassBubble title={t("friends.onlineFriends.nudge", { friend: nudge.nickname || friendLabel })} picture={<PlacePicture id="school" learner={learner} />} actions={[
                { label: t("friends.onlineFriends.goToo"), primary: true, onClick: () => void respondToNudge(nudge.id, true) },
                { label: t("world.city.notNow"), onClick: () => void respondToNudge(nudge.id, false) },
              ]} />
            )}
            {missionsOpen && onPlanStep && (
              <GlassPanel title={t("todayPlan.title")} closeLabel={t("world.city.notNow")} onClose={closeMissions}>
                <WorldPlanProvider completedLevels={completedLevels}>
                  <PlanPanel onStep={step => onPlanStep(step, arrival ?? planPlace ?? "cityhall")} onOpenHome={onBack} onClose={closeMissions}
                    journey={travel && planPlace === "cityhall" ? {
                      travel, revision,
                      onArrival: (_, place) => {
                        setArrival(place);
                        dismissed.current = place;
                        publish({ state: "arrived", place });
                      },
                    } : undefined}
                    venue={planPlace === "cityhall" ? undefined : planPlace} back={backStep} />
                </WorldPlanProvider>
              </GlassPanel>
            )}
            {thinking.mounted && !friendsOpen && (
              <CityMap learner={learner} leaving={thinking.leaving} at={city.current?.beside() ?? null} going={going} onPick={choose} onClose={() => setWondering(false)}
                footer={travel && motionOK && <GlassButton wide onClick={() => { stop(); setWondering(false); justWalk(); }}>{t("world.city.justWalk")}</GlassButton>} />
            )}
            {playground && !missionsOpen && !friendsOpen && (
              <ChoiceBubble bottom={bubbleBottom} title={t("world.city.play.title")} closeLabel={t("world.city.objects.close")} onClose={() => setPlayground(null)}
                choices={PLAY_MOVES.map((move) => ({ id: move, label: t(`world.city.play.${move}`) }))}
                onPick={(move) => void city.current?.play(playground, move)} />
            )}
            {practising && !missionsOpen && !friendsOpen && <GardenPractice onClose={() => setPractising(false)} />}
            {reading && !missionsOpen && !friendsOpen && (
              <GlassFactCard
                bottom={bubbleBottom}
                fact={textFor(reading.card.text, language, languages)}
                badge={reading.fresh ? t("world.city.objects.signNew") : undefined}
                found={{ done: reading.found, total: signTotal, label: t("world.city.objects.signFound", { count: reading.found, total: signTotal }) }}
                closeLabel={t("world.city.objects.close")}
                onClose={() => setReading(null)}
                picture={reading.card.picture.startsWith("sign-") ? (
                  <SvgAsset
                    id={reading.card.picture}
                    size={64}
                    title=""
                    /* Before the shared library has this picture (a new deploy), draw the shipped one. */
                    fallback={<SvgMarkup markup={svgMarkupFor(reading.card.picture) ?? ""} size={64} />}
                  />
                ) : reading.card.picture ? <WordPicture id={reading.card.picture} label="" size={64} /> : undefined}
              />
            )}
            {resting && !missionsOpen && !friendsOpen && (
              <GlassBubble bottom={bubbleBottom} title={t("world.city.objects.resting")} actions={[
                { label: t("world.city.objects.getUp"), primary: true, onClick: () => { city.current?.getUp(); setResting(false); } },
              ]} />
            )}
            {here && !meeting && !missionsOpen && !friendsOpen && (
              <GlassBubble leaving={asking.leaving} bottom={bubbleBottom}
                title={soon ? t("world.city.soonHere", { place: t(here.label) })
                  : closedAt ? t("world.city.time.closed", { place: t(here.label) })
                  : t("world.city.goInto", { place: t(here.label) })}
                actions={soon || closedAt
                  ? [{ label: t("world.city.ok"), onClick: () => { dismissed.current = here.id; setAt(null); } }]
                  : [
                      { label: t("world.city.goIn"), primary: true, big: true, icon: <DoorOpen />, disabled: entering, onClick: () => void goIn(here.id) },
                    ]}
                close={soon || closedAt ? undefined : { label: t("world.city.notNow"), onClick: () => { dismissed.current = here.id; setAt(null); } }}
                /* Another way on, not another "go in": a glass tile with its own picture. */
                beside={onPlanStep && completedLevels && !soon && !closedAt && (here.id === "school" || here.id === "library") && (
                  <button type="button" disabled={entering} onClick={() => setPlanPlace(here.id)}
                    className={`${glassTile()} flex min-h-12 items-center gap-1.5 px-3 text-left text-sm font-bold text-slate-800 disabled:opacity-50`}>
                    <ListChecks aria-hidden className="size-5 shrink-0 text-violet-700" />
                    <span className="min-w-0">{t("todayPlan.title")}</span>
                  </button>
                )}>
                {/* The next lesson stands alone: a phone has room for it or the other lines, never both above "Go in". */}
                {!soon && !closedAt && !doorLesson && <p className={`${GLASS_TEXT} text-center`}>{t(`world.city.does.${here.id}`)}</p>}
                {doorLesson && onPlanStep && (
                  <GlassNextCard label={t("world.city.recap.next")} title={doorLesson.title} disabled={entering}
                    picture={<UIUnitPicture unitId={doorLesson.level.unitId} icons={doorLesson.level.icons} className="size-14" />}
                    onClick={() => onPlanStep(doorLesson.step, here.id)}>
                    <LevelSteps glass level={doorLesson.level} />
                  </GlassNextCard>
                )}
                {growthHere && !doorLesson && <GrowthAtDoor item={growthHere} />}
                {closedAt && <p className="mt-1 text-sm font-medium text-slate-700">
                  {t("world.city.time.opensAt", { time: formatDate(closedAt, { hour: "numeric", minute: "2-digit" }, language) })}
                </p>}
                {doorCard && !doorLesson && !soon && !closedAt && (
                  <GlassPlaceCard key={doorCard.id} lang={languageFor(doorCard.text, language, languages)}
                    picture={doorCard.picture ? <WordPicture id={doorCard.picture} label="" size={52} /> : undefined}
                    badge={placeCardBadge(doorCard)} text={textFor(doorCard.text, language, languages)}
                    choices={doorCard.kind === "question" ? doorCard.choices.map((c) => textFor(c.text, language, languages)) : undefined}
                    answer={doorCard.kind === "question" ? doorCard.answer : null}
                    after={doorCard.kind === "question" ? textFor(doorCard.after, language, languages) : undefined}
                    labels={placeCardLabels()} />
                )}
              </GlassBubble>
            )}
          </div>
        );
      }}
    </WorldScreen>
  );
}
