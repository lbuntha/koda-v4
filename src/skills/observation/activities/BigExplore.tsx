import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Clock, Map as MapIcon, Star, Volume2, X } from "lucide-react";
import type { ActivityProps } from "../../types";
import { isPractice, playChrome, type DemoPhase, type DemoStep, type RoundQuestion } from "../../kit";
import type { Pace } from "../../kit/round/pace";
import { ALL_KINDS, isAlive, SETS, thingKey, TINTS, ThingPicture, type AnyKind, type Hidden, type SetId, type Thing } from "../../kit/world3d/hunt";
import { supportsWebGL } from "../../kit/world3d/supportsWebGL";
import { besideSpot, CHECK, createWays, dealExplore, explorePlace, ExploreMapPanel, KODA_RADIUS, mapRound, spotOf, type ExploreEvents, type ExploreHandle, type ExploreMap, type ExploreSpec, timeFor, type Flat } from "../../kit/world3d/explore";
import { PlaceRound } from "../../kit/world3d/round/PlaceRound";
import { usePlaceRound } from "../../kit/world3d/round/usePlaceRound";
import { objectSounds } from "../../kit/world3d/sound/objectSounds";
import { GlassButton } from "../../kit/world3d/ui/GlassButton";
import { GLASS_PICTURE } from "../../kit/world3d/ui/glass";
import { to } from "../internal/i18n";
import { addFind, readFinds } from "../internal/finds";
import { isWorldId, landOf, WORLDS, type WorldId } from "../internal/worlds";
import { WantedCard } from "./HiddenHunt";

/** What a lesson may set. */
export interface ExploreSetup {
  world?: string;
  /** What hides here: the first set is this level's own, the rest hide along. */
  things?: SetId[];
  /** One friend to find in each. */
  steps?: ExploreSpec[];
  practice?: boolean;
}
type ExploreProps = ActivityProps<{ question?: ExploreSetup; [key: string]: unknown }>;

export interface ExploreQuestion extends RoundQuestion {
  spec: ExploreSpec;
  hunt: Hidden[];
  goal: Hidden;
  /** Seconds on the clock, or none. */
  seconds?: number;
}

const DEFAULT_STEPS: ExploreSpec[] = [{ clue: "picture", decoys: 1 }, { clue: "picture", decoys: 2 }];
/** Time to hear what the friend says about itself. Next is always there for the quick ones. */
const MEET_MS = 9000;
const NO_HELP = Number.POSITIVE_INFINITY;

/** What the trip has been so far: the brain sends the child somewhere new. */
export interface Trip {
  at: Flat;
  visits: ReadonlyMap<string, number>;
  recent: ReadonlySet<string>;
  found: ReadonlySet<AnyKind>;
}

/** Search n (1-based) on the land round Koda. Pure but for `random`. `again`: the same friend hides once more, near. */
export function buildSearch(setup: ExploreSetup, map: ExploreMap, index: number, pace: Pace, trip: Trip, random: () => number = Math.random, again?: Thing): ExploreQuestion {
  const steps = setup.steps?.length ? setup.steps : DEFAULT_STEPS;
  const spec = steps[Math.min(index, steps.length) - 1];
  // Near enough to choose by; the clock gets the true walk.
  const walk = ({ x, z }: Flat) => Math.hypot(x - trip.at.x, z - trip.at.z) * 1.15;
  // Without 3D only the first friends have a drawing.
  const sets: SetId[] = setup.things?.length && supportsWebGL() ? setup.things : ["friends"];
  const hunt = dealExplore({ map, spec: spec.clue === "colour" && !SETS[sets[0]].some((kind) => TINTS[kind as AnyKind]) ? { ...spec, clue: "picture" } : spec, sets, pace, walk, again, visits: trip.visits, recent: trip.recent, found: trip.found, random });
  const goal = hunt[0];
  let seconds: number | undefined;
  if (spec.timed && !setup.practice) {
    const spot = map.spots.find(({ id }) => id === goal.nook)!;
    seconds = timeFor(createWays(map.solids, map.area, KODA_RADIUS).length(trip.at, besideSpot(spot, trip.at, map)), pace);
  }
  return { id: `search-${index}-${Math.floor(random() * 1e9)}`, taskKind: "find_hidden", prompt: to(`explore.find.${spec.clue === "picture" && !isAlive(goal.thing.kind) ? "thing" : spec.clue}`), expected: thingKey(goal.thing), itemCount: 1, spec, hunt, goal, seconds };
}

export const findName = (thing: Thing): string => (thing.tint && !["bird", "snail", "rabbit"].includes(thing.kind) ? to(`tinted.${thing.tint}`, { thing: to(`things.${thing.kind}`) }) : to(`things.${thingKey(thing)}`));
const thingName = findName;

/** The adventure: walk a big place with Koda, come near, and check who is hiding. */
export const BigExplore: React.FC<ExploreProps> = (activity) => {
  const { koda, params } = activity;
  const setup: ExploreSetup = params.question ?? {};
  const worldId: WorldId = isWorldId(setup.world) ? setup.world : "jungle";
  const { scenery } = WORLDS[worldId];
  /* A new land each visit, and the part of it round Koda now. */
  const [land] = useState(() => landOf(worldId, Math.floor(Math.random() * 1e9)));
  const [map, setMap] = useState(() => mapRound(land, land.start));
  const practising = isPractice(setup);
  const trip = useRef({ visits: new Map<string, number>(), recent: new Set<string>(), found: new Set<AnyKind>() });
  const live = useRef<ExploreHandle | null>(null);

  const place = usePlaceRound<ExploreQuestion, ExploreHandle>({
    activity,
    totalQuestions: (setup.steps ?? DEFAULT_STEPS).length,
    nextQuestion: (index, pace = 0) => buildSearch(setup, live.current?.land() ?? map, index, pace, { ...trip.current, at: live.current?.where() ?? land.start }),
    demoKey: "big-adventure",
    atPlace: true,
  });
  const { round, question, scene, say, started, is3d, nudger } = place;
  const { clue } = question.spec;
  /** Somebody hides near again when the child walked away from everyone. */
  const [moved, setMoved] = useState<ExploreQuestion | null>(null);
  const hunt = moved?.id === question.id ? moved.hunt : question.hunt;
  const shadow = clue === "shadow";
  /* A level of listening needs the place's sounds: without them the child gets the picture. */
  const chimes = koda.config.isEnabled("sound_chimes", true);
  const byEar = clue === "sound" && is3d && chimes && koda.sound.isEnabled();
  /** The hiding place being compared with the picture. */
  const [checking, setChecking] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [found, setFound] = useState("");
  const [looked, setLooked] = useState<ReadonlySet<string>>(new Set());
  const [visited, setVisited] = useState<ReadonlySet<string>>(new Set());
  const [mapOpen, setMapOpen] = useState(false);
  /** This question: leaving it makes its late steps stop. */
  const turn = useRef(0);
  const done = found === question.id;
  const [finds, setFinds] = useState<ReadonlySet<AnyKind>>(() => readFinds());

  useEffect(() => {
    live.current = is3d ? scene.current : null;
    if (is3d && scene.current) setMap(scene.current.land());
    scene.current?.deal(question.hunt);
    trip.current.recent = new Set(question.hunt.map((h) => h.nook));
    setChecking(null);
    setLooked(new Set());
    return () => void (turn.current += 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id, is3d]);

  /* The next searches open with their own words; PlaceRound says the first one. */
  useEffect(() => {
    if (started && round.index > 1 && !practising) void say(question.prompt ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const free = started && !checking && !mapOpen && !done && !round.feedback && !round.score;
  useEffect(() => scene.current?.play(free), [free, is3d, question.id, scene]);

  /* The clock: runs only while the child may walk. In time earns a star; late, Koda comes to help. */
  const [left, setLeft] = useState(0);
  const used = useRef(0);
  const [stars, setStars] = useState(0);
  useEffect(() => {
    used.current = 0;
    setLeft(question.seconds ?? 0);
  }, [question.id, question.seconds]);
  useEffect(() => {
    if (!free || !is3d) return;
    const clock = window.setInterval(() => {
      used.current += 0.25;
      if (!question.seconds) return;
      const now = Math.max(0, question.seconds - used.current);
      setLeft(now);
      if (now > 0 && now <= 5 && Number.isInteger(now) && chimes) objectSounds.play("tick", scene.current?.where() ?? land.start);
      if (now === 0 && used.current - question.seconds < 0.25) {
        void say(to("explore.late"));
        scene.current?.help();
      }
    }, 250);
    return () => window.clearInterval(clock);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [free, is3d, question.id]);

  /* By ear: the call comes right after the words, and again whenever the child taps the card. */
  const listen = () => {
    koda.speech.stop();
    window.setTimeout(() => scene.current?.call(question.goal.thing), 120);
  };
  useEffect(() => {
    if (!byEar || !started) return;
    const clock = window.setTimeout(() => scene.current?.call(question.goal.thing), 2200);
    return () => window.clearTimeout(clock);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [byEar, started, question.id]);

  const events = useRef<ExploreEvents>({ near() {}, zone() {}, moved() {}, lost() {}, help() {} });
  events.current = {
    near: (spot) => spot && setLooked((seen) => (seen.has(spot) ? seen : new Set(seen).add(spot))),
    moved: setMap,
    lost() {
      const near = buildSearch(setup, scene.current!.land(), round.index, 0, { ...trip.current, at: scene.current!.where() }, Math.random, question.goal.thing);
      setMoved({ ...near, id: question.id });
      scene.current!.deal(near.hunt);
    },
    zone(id, name) {
      const { visits } = trip.current;
      // The name of a sight, once in a game.
      if (name && !visits.has(name) && !practising && started) {
        visits.set(name, 1);
        void say(to(`worlds.${worldId}.zones.${name}`), { quiet: true });
      }
      visits.set(id, (visits.get(id) ?? 0) + 1);
      setVisited((seen) => (seen.has(id) ? seen : new Set(seen).add(id)));
    },
    help(level) {
      round.useSupport("hint", level > 1 ? 2 : 1);
      const line = to(`explore.help.${level}`);
      if (place.speaks && koda.config.isEnabled("guide_voice", true)) void say(line);
      else nudger.nudge(line);
    },
  };

  useEffect(() => objectSounds.choose(() => ({ on: true, style: "A", loudness: "medium" })), []);
  const helpAfter = practising || !koda.config.isEnabled("guide_coach", true) ? NO_HELP : koda.config.get("coachIdleSeconds", 15);
  const build = useMemo(
    () => explorePlace(land, scenery, {
      check: to("explore.check"),
      helpAfter,
      sounds: chimes ? objectSounds : undefined,
      events: { near: (spot) => events.current.near(spot), zone: (id, name) => events.current.zone(id, name), moved: (now) => events.current.moved(now), lost: () => events.current.lost(), help: (level) => events.current.help(level) },
    }),
    [land, scenery, helpAfter, chimes],
  );

  const here = checking ? hunt.find((h) => h.nook === checking) : undefined;
  const check = async (spot: string) => {
    if (!free || !hunt.some((h) => h.nook === spot)) return;
    const mine = turn.current;
    playChrome(koda, "pop");
    koda.haptics.tap();
    nudger.clear();
    setReady(!is3d);
    setChecking(spot);
    void say(to("explore.same"), { quiet: true });
    await scene.current?.look(spot);
    if (mine === turn.current) setReady(true);
  };
  const back = () => {
    setChecking(null);
    scene.current?.leave();
  };
  const answer = async (same: boolean) => {
    if (!here || !ready) return;
    const mine = turn.current;
    setReady(false);
    if (!same) {
      back();
      // Saying no to somebody else is good looking; saying no to the friend is worth one more look.
      if (!practising) void say(to(here.wanted ? "explore.again" : "explore.rightNo"));
      return;
    }
    if (!here.wanted) {
      playChrome(koda, "error");
      await scene.current?.refuse(here.nook);
      if (mine !== turn.current) return;
      back();
      round.submit({ correct: false, given: thingKey(here.thing), expected: question.expected, errorKind: "unknown", title: to("hunt.other.title"), message: to(`explore.look.${clue}`) });
      return;
    }
    setFound(question.id);
    const fast = Boolean(question.seconds) && used.current <= question.seconds!;
    const best = fast && Boolean(koda.personalBests?.record(`find:${activity.lesson?.id ?? worldId}`, used.current * 1000));
    if (fast) setStars((n) => n + 1);
    addFind(here.thing.kind);
    setFinds(new Set([...readFinds(), ...finds, here.thing.kind]));
    void say(thingName(here.thing), { quiet: true });
    setChecking(null);
    koda.haptics.success();
    playChrome(koda, "success");
    trip.current.found.add(here.thing.kind);
    await scene.current?.find(here.nook);
    if (mine !== turn.current) return;
    scene.current?.leave();
    await scene.current?.cheer();
    if (mine !== turn.current) return;
    round.submit({ correct: true, given: question.expected, expected: question.expected, title: to(best ? "explore.foundBest" : fast ? "explore.foundFast" : "explore.found", { thing: thingName(here.thing), seconds: Math.max(1, Math.round(used.current)) }), message: to(`facts.${here.thing.kind}`) });
    // It says what it is, in its own words.
    void say(to(`facts.${here.thing.kind}`), { quiet: true });
  };

  const onPick = (id: string) => {
    if (id === "ground") return nudger.clear();
    if (id === "koda") return practising ? undefined : scene.current?.help();
    const spot = spotOf(id);
    if (id.startsWith(CHECK)) void check(spot);
    else scene.current?.visit(spot);
  };

  const wordsOf = (spot: (typeof map.spots)[number]) => {
    const name = map.zones.find((zone) => zone.id === spot.zone)?.name;
    return name ? to("explore.spotIn", { spot: to(`nooks.${spot.cover}`), zone: to(`worlds.${worldId}.zones.${name}`) }) : to(`nooks.${spot.cover}`);
  };
  /** Without 3D a dozen places, with everyone who hides among them, are the whole game. */
  const shown = is3d ? map.spots : [...map.spots].sort((a, b) => Number(hunt.some((h) => h.nook === b.id)) - Number(hunt.some((h) => h.nook === a.id))).slice(0, 12).sort((a, b) => a.id.localeCompare(b.id));
  /** The same game as buttons: every hiding place, and who shows there. */
  const buttons = (flat: boolean) =>
    shown.map((spot) => {
      const who = done ? undefined : hunt.find((h) => h.nook === spot.id);
      return (
        <button
          key={spot.id}
          type="button"
          aria-label={who ? to("hunt.spotShows", { spot: wordsOf(spot), thing: thingName(who.thing) }) : wordsOf(spot)}
          onClick={() => (flat || looked.has(spot.id) ? (setLooked((seen) => new Set(seen).add(spot.id)), void check(spot.id)) : scene.current?.visit(spot.id))}
          className={flat ? "koda-press relative min-h-28 overflow-hidden rounded-3xl bg-gradient-to-b from-sky-100 to-emerald-100" : undefined}
        >
          {flat && who && <span aria-hidden className="absolute inset-x-0 top-2 flex justify-center"><ThingPicture thing={who.thing} className="size-16" /></span>}
          {flat && <span aria-hidden className="absolute inset-x-0 bottom-0 flex h-[58%] items-center justify-center rounded-t-[2rem] bg-emerald-700 px-2 text-base font-bold text-white">{to(`nooks.${spot.cover}`)}</span>}
        </button>
      );
    });

  const worldName = to(`worlds.${worldId}.name`);
  return (
    <PlaceRound
      place={place}
      t={to}
      name={to("title")}
      from={worldName}
      prompt={question.prompt ?? ""}
      sceneLabel={to("hunt.scene", { place: worldName })}
      build={build}
      flat={<div role="group" aria-label={to("hunt.scene", { place: worldName })} className="grid h-full w-full grid-cols-2 content-start gap-3 overflow-auto bg-sky-200 p-3 pb-36 pt-16 sm:grid-cols-4 sm:pr-32">{buttons(true)}</div>}
      controls={buttons(false)}
      onPick={onPick}
      hints={[]}
      demoSteps={demoSteps()}
      demoScene={(step, phase) => <Demo step={step} phase={phase} />}
      lessonId="jungle-adventure"
      glass
      lasting
      praiseMs={MEET_MS}
    >
      {is3d && free && (
        <button type="button" onClick={() => setMapOpen(true)} aria-label={to("explore.map")} className={`koda-glass koda-press absolute left-3 top-[4.25rem] z-20 grid size-12 place-items-center rounded-full text-violet-800 ${clue === "map" && !looked.size ? "outline-4 outline-violet-600 motion-safe:animate-pulse" : ""}`}>
          <MapIcon className="size-6" />
        </button>
      )}
      {!round.feedback && !round.score && !checking && (
        <ul aria-label={to("hunt.wanted")} className="koda-glass absolute right-3 top-3 z-10 rounded-[1.75rem] p-1.5">
          {byEar && !done ? (
            <li><button type="button" onClick={listen} aria-label={to("explore.hear")} className="koda-press koda-glass-chip flex w-[5.25rem] flex-col items-center rounded-3xl px-1 pb-1.5 pt-1">
              <span className="grid size-14 place-items-center rounded-full bg-violet-600 text-white"><Volume2 className="size-8" /></span>
              <span className="text-sm font-bold leading-5 text-slate-900">{to("hunt.who")}</span>
            </button></li>
          ) : clue === "part" && !done ? (
            <li><button type="button" onClick={() => void say(question.prompt ?? "", { quiet: true })} aria-label={question.prompt} className="koda-press koda-glass-chip flex w-[5.25rem] flex-col items-center rounded-3xl px-1 pb-1.5 pt-1"><PartPicture thing={question.goal.thing} size="size-14" /><span className="text-sm font-bold leading-5 text-slate-900">{to("hunt.who")}</span></button></li>
          ) : (
            <WantedCard key={question.id} thing={question.goal.thing} name={thingName(question.goal.thing)} shadow={shadow} found={done} onPeek={() => {}} onHear={() => void say(shadow && !done ? (question.prompt ?? "") : thingName(question.goal.thing), { quiet: true })} />
          )}
          {question.seconds && !done && started && (
            <li role="timer" aria-label={to("explore.time", { seconds: Math.ceil(left) })} className={`mt-1.5 flex items-center justify-center gap-1 rounded-full px-2 py-1 text-base font-black tabular-nums ${left <= 0 ? "text-slate-500" : left <= 5 ? "bg-pink-600 text-white motion-safe:animate-pulse" : "koda-glass-chip text-violet-900"}`}>
              <Clock aria-hidden className="size-4" strokeWidth={3} />{Math.ceil(left)}
            </li>
          )}
          {stars > 0 && <li aria-label={to("explore.stars", { count: stars })} className="mt-1 flex justify-center text-violet-600">{Array.from({ length: stars }, (_, i) => <Star key={i} aria-hidden className="size-4 fill-current" />)}</li>}
        </ul>
      )}
      {here && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center [@media(max-height:500px)]:justify-end p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div role="dialog" aria-label={to("explore.same")} className="koda-glass-strong koda-thought pointer-events-auto w-full max-w-md rounded-[2rem] p-4 [@media(max-height:500px)]:max-w-64 [@media(max-height:500px)]:p-2.5">
            <div className="flex items-center gap-4">
              {byEar ? <button type="button" onClick={listen} aria-label={to("explore.hear")} className={`${GLASS_PICTURE} koda-press`}><span className="grid size-14 place-items-center rounded-full bg-violet-600 text-white"><Volume2 className="size-8" /></span></button>
                : <span className={GLASS_PICTURE}>{clue === "part" ? <PartPicture thing={question.goal.thing} size="size-16" /> : <ThingPicture thing={question.goal.thing} shadow={shadow} className="size-16" />}</span>}
              {!is3d && <span className={GLASS_PICTURE}><ThingPicture thing={here.thing} className="size-16" /></span>}
              <p className="text-xl [@media(max-height:500px)]:text-base font-black leading-tight text-slate-900">{to(byEar ? "explore.sameSound" : "explore.same")}</p>
            </div>
            <div className="mt-3 flex gap-2 [@media(max-height:500px)]:mt-2 [@media(max-height:500px)]:gap-1.5">
              <GlassButton big icon={<X className="text-pink-700" strokeWidth={3} />} disabled={!ready} className="flex-1 px-3! [@media(max-height:500px)]:min-h-12! [@media(max-height:500px)]:px-1.5! [@media(max-height:500px)]:text-sm!" onClick={() => void answer(false)}>{to("explore.no")}</GlassButton>
              <GlassButton big icon={<Check className="text-emerald-700" strokeWidth={3} />} disabled={!ready} className="flex-1 px-3! [@media(max-height:500px)]:min-h-12! [@media(max-height:500px)]:px-1.5! [@media(max-height:500px)]:text-sm!" onClick={() => void answer(true)}>{to("explore.yes")}</GlassButton>
            </div>
          </div>
        </div>
      )}
      {mapOpen && is3d && (
        <ExploreMapPanel map={map} unknown={to("hunt.who")} title={worldName} close={to("explore.close")} nameOf={(zone) => to(`worlds.${worldId}.zones.${zone}`)} where={() => scene.current?.where() ?? land.start}
          visited={visited} looked={looked} marked={clue === "map" ? new Set(hunt.flatMap((h) => map.spots.find((s) => s.id === h.nook)?.zone ?? [])) : undefined}
          finds={{ title: to("explore.finds"), count: `${finds.size}/${ALL_KINDS.length}`, page: <FindsPage finds={finds} say={(line) => void say(line, { quiet: true })} call={(thing) => scene.current?.call(thing)} /> }} onClose={() => setMapOpen(false)}
          onGo={(zone) => {
            setMapOpen(false);
            scene.current?.play(true);
            scene.current?.goTo(zone);
          }} />
      )}
    </PlaceRound>
  );
};

/** A close look at one bit of it: the picture, much bigger than its window. */
const PartPicture: React.FC<{ thing: Thing; size: string }> = ({ thing, size }) => (
  <span className={`relative block overflow-hidden rounded-2xl bg-white/70 ${size}`}><ThingPicture thing={thing} className="absolute -left-[62%] -top-[38%] size-[250%]" /></span>
);

/** Everything there is to find, set by set; what is not found yet is a question mark. Tap one to meet it again. */
const FindsPage: React.FC<{ finds: ReadonlySet<AnyKind>; say(line: string): void; call(thing: Thing): void }> = ({ finds, say, call }) => {
  const [open, setOpen] = useState<AnyKind | null>(null);
  const meet = (kind: AnyKind) => {
    setOpen(kind);
    say(to(`facts.${kind}`));
  };
  if (open) {
    const set = (Object.keys(SETS) as SetId[]).find((id) => (SETS[id] as readonly AnyKind[]).includes(open))!;
    const name = thingName({ kind: open });
    return (
      <article aria-label={name} className="flex flex-col items-center px-3 pb-2 text-center">
        <span className="koda-glass-chip grid size-40 place-items-center rounded-[2rem]"><ThingPicture thing={{ kind: open }} className="size-32" /></span>
        <h3 className="mt-3 text-2xl font-black text-slate-900">{name}</h3>
        <p className="text-sm font-bold text-violet-700">{to(`sets.${set}`)}</p>
        <p className="mt-2 max-w-xs text-balance text-lg font-semibold leading-snug text-slate-900">{to(`facts.${open}`)}</p>
        <div className="mt-4 flex gap-2">
          <GlassButton icon={<ArrowLeft />} onClick={() => setOpen(null)}>{to("explore.back")}</GlassButton>
          <button type="button" onClick={() => call({ kind: open })} aria-label={to("explore.hear")} className="koda-press grid size-12 shrink-0 place-items-center rounded-full bg-violet-600 text-white"><Volume2 className="size-6" /></button>
        </div>
      </article>
    );
  }
  return (
    <div className="grid gap-3 p-1">
      {(Object.keys(SETS) as SetId[]).map((set) => (
        <section key={set} aria-label={to(`sets.${set}`)}>
          <h3 className="px-1 text-sm font-black text-slate-900">{to(`sets.${set}`)}</h3>
          <ul className="mt-1 grid grid-cols-[repeat(auto-fill,minmax(3.75rem,1fr))] gap-1.5">
            {SETS[set].map((kind) => finds.has(kind) ? (
              <li key={kind}><button type="button" onClick={() => meet(kind)} aria-label={thingName({ kind })} className="koda-press koda-glass-chip grid aspect-square w-full place-items-center rounded-2xl"><ThingPicture thing={{ kind }} className="size-12" /></button></li>
            ) : <li key={kind} className="grid aspect-square place-items-center rounded-2xl bg-white/35 text-2xl font-black text-violet-400"><span aria-hidden>?</span><span className="sr-only">{to("explore.notYet")}</span></li>)}
          </ul>
        </section>
      ))}
    </div>
  );
};

const demoSteps = (): DemoStep[] => [
  { caption: to("explore.demo.walk"), hand: [[0.25, 0.8]] },
  { caption: to("explore.demo.near"), hand: [[0.68, 0.55]] },
  { caption: to("explore.demo.check"), hand: [[0.68, 0.24]] },
];

/** The demo: tap the path, a tail shows by the bush, then Check. */
const Demo: React.FC<{ step: number; phase: DemoPhase }> = ({ step, phase }) => {
  const near = step > 0;
  const out = step === 2 && phase === "done";
  return (
    <div aria-hidden className="relative h-full w-full overflow-hidden rounded-3xl bg-gradient-to-b from-sky-200 to-emerald-300">
      <div className="absolute -bottom-[10%] left-[18%] h-[75%] w-[22%] -skew-x-12 rounded-[3rem] bg-orange-200" />
      <div className={`absolute left-[68%] -translate-x-1/2 transition-all duration-500 ${out ? "top-[22%]" : near ? "top-[32%]" : "top-[42%]"}`}><ThingPicture thing={{ kind: "rabbit" }} className="size-24" /></div>
      <div className="absolute left-[68%] top-[56%] h-[26%] w-[32%] -translate-x-1/2 rounded-t-full bg-emerald-700" />
      {step === 2 && !out && <div className="absolute left-[68%] top-[16%] -translate-x-1/2 rounded-full bg-violet-700 px-5 py-2 text-lg font-black text-white">{to("explore.check")}</div>}
      <div className={`absolute size-10 rounded-full bg-violet-600 ring-4 ring-white transition-all duration-700 ${near ? "left-[40%] top-[62%]" : phase === "done" ? "left-[26%] top-[70%]" : "left-[20%] top-[82%]"}`} />
    </div>
  );
};
