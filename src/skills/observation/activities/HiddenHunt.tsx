import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, MapPin } from "lucide-react";
import type { ActivityProps } from "../../types";
import { composeHints, isPractice, playChrome, type DemoPhase, type DemoStep, type RoundQuestion } from "../../kit";
import { dealHunt, huntPlace, nookOf, ThingPicture, thingKey, type Hidden, type HuntHandle, type HuntSpec, type Thing, type AnyKind } from "../../kit/world3d/hunt";
import { PlaceRound } from "../../kit/world3d/round/PlaceRound";
import { usePlaceRound } from "../../kit/world3d/round/usePlaceRound";
import { objectSounds } from "../../kit/world3d/sound/objectSounds";
import { to } from "../internal/i18n";
import { PLACE_PICTURES } from "../internal/places/pictures";
import { FAIR, isPlaceId, PLACE_IDS, PLACES, type PlaceId } from "../internal/places";

/** What a lesson may set. */
export interface HuntSetup {
  /** The place, when the lesson fixes it. Without it the child chooses. */
  place?: string;
  /** What each question asks for, in order. */
  steps?: HuntSpec[];
  practice?: boolean;
}
export interface HuntParams {
  question?: HuntSetup;
  [key: string]: unknown;
}
type HuntProps = ActivityProps<HuntParams>;

export interface HuntQuestion extends RoundQuestion {
  spec: HuntSpec;
  hunt: Hidden[];
}

const DEFAULT_STEPS: HuntSpec[] = [{ find: 2, show: "easy" }, { find: 3, show: "easy" }];
/** This many empty places tapped in one question is guessing, not looking. */
const GUESSING = 4;
/** How long the pictures stay up before they turn over, and how long a peek lasts (ms). */
const lookingMs = (pictures: number) => 2000 + pictures * 1000;
const PEEK_MS = 1600;

const thingName = (thing: Thing): string => to(`things.${thingKey(thing)}`);
const wantedOf = (question: HuntQuestion): Hidden[] => question.hunt.filter((h) => h.wanted);

/** Where each animal hid last time in each place, so it hides somewhere new. */
const lastNooks = new Map<PlaceId, Map<AnyKind, string>>();

/** Hunt n (1-based) in a place. Pure but for `random`. */
export function buildHunt(setup: HuntSetup, place: PlaceId, index: number, random: () => number = Math.random, last?: ReadonlyMap<AnyKind, string>): HuntQuestion {
  const steps = setup.steps?.length ? setup.steps : DEFAULT_STEPS;
  const spec = steps[Math.min(index, steps.length) - 1];
  const hunt = dealHunt(spec, FAIR[place], random, last);
  const names = hunt.filter((h) => h.wanted).map((h) => thingKey(h.thing));
  return {
    id: `hunt-${index}-${Math.floor(random() * 1e9)}`,
    taskKind: "find_hidden",
    prompt: to(spec.remember ? "hunt.remember" : "hunt.find", { count: names.length }),
    expected: names.join(","),
    itemCount: names.length,
    spec,
    hunt,
  };
}

/** Help that says how to look, never where. */
export const huntHints = (question: HuntQuestion, practice: boolean, kidTip?: string): string[] =>
  practice ? [] : composeHints(kidTip, to(question.spec.decoy === "colour" ? "hunt.hint.colour" : question.spec.remember ? "hunt.hint.peek" : question.spec.shadow ? "hunt.hint.shape" : "hunt.hint.look"));

/** The game: first choose where to play, then play there. */
export const HiddenHunt: React.FC<HuntProps> = (activity) => {
  const fixed = (activity.params.question ?? {}).place;
  const [place, setPlace] = useState<PlaceId | null>(isPlaceId(fixed) ? fixed : null);
  if (!place) return <PlaceChooser title={activity.lesson?.title} onBack={activity.koda.ui.exit} onChoose={setPlace} />;
  return <HuntRound key={place} {...activity} place={place} onChangePlace={isPlaceId(fixed) ? undefined : () => setPlace(null)} />;
};

const PlaceChooser: React.FC<{ title?: string; onBack(): void; onChoose(place: PlaceId): void }> = ({ title, onBack, onChoose }) => (
  <section aria-labelledby="hunt-places" className="mx-auto w-full max-w-4xl rounded-[2rem] bg-gradient-to-b from-sky-200 via-violet-100 to-emerald-100 p-4 sm:p-6">
    <div className="flex items-center gap-3">
      <button type="button" onClick={onBack} aria-label={to("places.back")} className="koda-glass koda-press grid size-12 shrink-0 place-items-center rounded-full text-slate-900">
        <ChevronLeft className="size-7" />
      </button>
      <div className="min-w-0">
        {title && <p className="truncate text-sm font-bold text-violet-700">{title}</p>}
        <h1 id="hunt-places" className="text-2xl font-black leading-tight text-slate-900 sm:text-3xl">{to("places.title")}</h1>
      </div>
    </div>
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      {PLACE_IDS.map((id) => (
        <button key={id} type="button" onClick={() => onChoose(id)} className="koda-glass koda-press overflow-hidden rounded-[2rem] p-2 text-left">
          <img src={PLACE_PICTURES[id]} alt="" draggable={false} className="aspect-video w-full rounded-3xl object-cover" />
          <span className="block px-3 pb-2 pt-3">
            <span className="block text-xl font-black leading-tight text-slate-900">{to(`places.${id}.name`)}</span>
            <span className="mt-1 block text-[15px] font-semibold text-slate-700">{to(`places.${id}.about`)}</span>
          </span>
        </button>
      ))}
    </div>
  </section>
);

const HuntRound: React.FC<HuntProps & { place: PlaceId; onChangePlace?(): void }> = ({ place: placeId, onChangePlace, ...activity }) => {
  const { koda, params } = activity;
  const setup: HuntSetup = params.question ?? {};
  const place = usePlaceRound<HuntQuestion, HuntHandle>({
    activity,
    totalQuestions: (setup.steps ?? DEFAULT_STEPS).length,
    nextQuestion: (index) => {
      const question = buildHunt(setup, placeId, index, Math.random, lastNooks.get(placeId));
      lastNooks.set(placeId, new Map(question.hunt.map((h) => [h.thing.kind, h.nook])));
      return question;
    },
    demoKey: "hide-and-seek",
    atPlace: true,
  });
  const { round, question, scene, say, started, copy, is3d, nudger } = place;
  const practising = isPractice(setup);
  const wanted = useMemo(() => wantedOf(question), [question]);
  const nooks = useMemo(() => [...new Set(Object.values(FAIR[placeId]).flatMap((pairs) => Object.keys(pairs).map((pair) => pair.split("@")[1])))], [placeId]);
  /** Nooks whose friend is out, in the order they were found. */
  const [found, setFound] = useState<string[]>([]);
  const tapped = useRef(new Set<string>());
  const empties = useRef(0);
  const [hiding, setHiding] = useState(false);
  /** This question: leaving it makes its late steps stop. */
  const turn = useRef(0);

  useEffect(() => {
    setFound([]);
    tapped.current = new Set();
    empties.current = 0;
    return () => void (turn.current += 1);
  }, [question.id]);

  /* The game opens like the real one: the friends run off to hide. */
  const ready = started && is3d;
  useEffect(() => {
    if (!ready || round.index !== 1) return;
    const mine = turn.current;
    setHiding(true);
    void scene.current?.hide().finally(() => mine === turn.current && setHiding(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, question.id]);

  /* A memory hunt: the pictures turn over after a good look, or as soon as the child starts to seek. */
  const [turned, setTurned] = useState("");
  const [peek, setPeek] = useState("");
  const remembering = Boolean(question.spec.remember) && turned !== question.id;
  const turnOver = () => {
    setTurned(question.id);
    if (!practising) void say(to("hunt.now"));
  };
  useEffect(() => {
    if (!remembering || !started || hiding) return;
    const clock = window.setTimeout(turnOver, lookingMs(wanted.length));
    return () => window.clearTimeout(clock);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remembering, started, hiding, question.id]);
  useEffect(() => {
    if (!peek) return;
    const clock = window.setTimeout(() => setPeek(""), PEEK_MS);
    return () => window.clearTimeout(clock);
  }, [peek]);

  /* The next hunts open with their own words; PlaceRound says the first one. */
  useEffect(() => {
    if (started && round.index > 1 && !practising) void say(question.prompt ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const done = found.length === wanted.length;
  const hints = huntHints(question, practising, copy.kidTip);
  /*
   * A child who is stuck gets help inside the scene, so nothing covers or moves
   * it: first Koda says how to look and looks that way, then runs over and points.
   */
  const coached = !practising && koda.config.isEnabled("guide_coach", true);
  const [moves, setMoves] = useState(0);
  const helps = useRef(0);
  const waiting = coached && ready && !hiding && !done && !round.feedback && !round.score;
  useEffect(() => void (helps.current = 0), [question.id, found.length]);
  useEffect(() => {
    if (!waiting) return;
    const help = () => {
      const next = wanted.find((h) => !tapped.current.has(h.nook));
      if (!next) return;
      const near = helps.current > 0;
      helps.current += 1;
      round.useSupport("hint", near ? 2 : 1);
      const line = near ? to("hunt.hint.move") : hints[0];
      if (place.speaks && koda.config.isEnabled("guide_voice", true)) void say(line);
      else nudger.nudge(line);
      scene.current?.lookAt(next.nook, near);
    };
    const clock = window.setInterval(help, 1000 * koda.config.get("coachIdleSeconds", 15));
    return () => window.clearInterval(clock);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, moves, found.length, question.id]);

  const wrong = (given: string, title: string, message: string) => {
    playChrome(koda, "error");
    round.submit({ correct: false, given, expected: question.expected, errorKind: "unknown", title, message });
  };

  const look = async (id: string) => {
    const nook = nookOf(id);
    if (!started || hiding || round.feedback || done || tapped.current.has(nook)) return;
    const mine = turn.current;
    const here = question.hunt.find((h) => h.nook === nook);
    if (remembering) turnOver();
    koda.haptics.tap();
    setMoves((n) => n + 1);
    nudger.clear();
    if (!here) {
      playChrome(koda, "pop");
      scene.current?.empty(nook);
      empties.current += 1;
      if (empties.current < GUESSING) return;
      empties.current = 0;
      wrong("empty", to("hunt.slow.title"), to("hunt.slow.message"));
      return;
    }
    tapped.current.add(nook);
    if (!here.wanted) {
      await scene.current?.refuse(nook);
      tapped.current.delete(nook);
      if (mine === turn.current) wrong(thingKey(here.thing), to("hunt.other.title"), to(question.spec.remember ? "hunt.hint.peek" : "hunt.other.message"));
      return;
    }
    playChrome(koda, "pop");
    await scene.current?.find(nook);
    if (mine !== turn.current) return;
    playChrome(koda, "success");
    setFound((list) => [...list, nook]);
    void say(thingName(here.thing), { quiet: true });
  };

  /* Everyone is out: they dance, then the board shows. */
  useEffect(() => {
    if (!done || !wanted.length || found.some((nook) => !wanted.some((h) => h.nook === nook))) return;
    const mine = turn.current;
    void (async () => {
      koda.haptics.success();
      await scene.current?.cheer();
      if (mine !== turn.current) return;
      round.submit({ correct: true, given: question.expected, expected: question.expected, title: to("hunt.done.title"), message: to("hunt.done.message") });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  /* The place's own sounds: leaves, steps, animal calls. Off with the family's or the skill's sound switch. */
  const chimes = koda.config.isEnabled("sound_chimes", true);
  useEffect(() => objectSounds.choose(() => ({ on: true, style: "A", loudness: "medium" })), []);
  const build = useMemo(() => huntPlace(PLACES[placeId], question.hunt, chimes ? objectSounds : undefined), [placeId, question.hunt, chimes]);

  /** The same game as buttons: what shows in each place, in words. */
  const buttons = (flat: boolean) =>
    nooks.map((nook) => {
      const here = question.hunt.find((h) => h.nook === nook);
      const out = found.includes(nook);
      const spot = to(`nooks.${nook}`);
      return (
        <button
          key={nook}
          type="button"
          disabled={out}
          aria-label={here && !out ? to("hunt.spotShows", { spot, thing: thingName(here.thing) }) : spot}
          onClick={() => void look(nook)}
          className={flat ? "koda-press relative min-h-28 overflow-hidden rounded-3xl bg-gradient-to-b from-sky-100 to-emerald-100 disabled:opacity-60" : undefined}
        >
          {flat && here && !out && (
            <span aria-hidden className="absolute inset-x-0 top-2 flex justify-center">
              <ThingPicture thing={here.thing} className="size-16" />
            </span>
          )}
          {flat && <span aria-hidden className="absolute inset-x-0 bottom-0 flex h-[58%] items-center justify-center rounded-t-[2rem] bg-emerald-700 px-2 text-base font-bold text-white">{spot}</span>}
        </button>
      );
    });

  return (
    <PlaceRound
      place={place}
      t={to}
      name={to("title")}
      from={to(`places.${placeId}.name`)}
      prompt={question.prompt ?? ""}
      sceneLabel={to("hunt.scene", { place: to(`places.${placeId}.name`) })}
      build={build}
      flat={
        <div role="group" aria-label={to("hunt.scene", { place: to(`places.${placeId}.name`) })} className="grid h-full w-full grid-cols-2 content-start gap-3 overflow-auto bg-sky-200 p-3 pb-32 pt-16 sm:grid-cols-3 sm:pb-3 sm:pr-32">
          {buttons(true)}
        </div>
      }
      controls={buttons(false)}
      onPick={(id) => void look(id)}
      hints={[]}
      demoSteps={demoSteps()}
      demoScene={(step, phase) => <Demo step={step} phase={phase} />}
      lessonId="spot-a-clue"
      glass
    >
      {onChangePlace && round.index === 1 && !found.length && !round.feedback && (
        <button type="button" onClick={onChangePlace} className="koda-glass koda-press absolute right-3 top-3 z-20 flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-bold text-slate-900">
          <MapPin aria-hidden className="size-5 text-violet-700" />
          {to("places.change")}
        </button>
      )}
      {!round.feedback && !round.score && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:inset-y-0 sm:left-auto sm:items-center sm:p-3">
          <ul aria-label={to("hunt.wanted")} className="koda-glass pointer-events-auto flex gap-1.5 rounded-[1.75rem] p-1.5 sm:flex-col [@media(min-width:640px)_and_(max-height:560px)]:grid [@media(min-width:640px)_and_(max-height:560px)]:grid-cols-2">
            {wanted.map((h) => (
              <WantedCard key={`${question.id}-${h.nook}`} thing={h.thing} shadow={question.spec.shadow} found={found.includes(h.nook)}
                flips={question.spec.remember}
                down={Boolean(question.spec.remember) && !remembering && !found.includes(h.nook) && peek !== h.nook}
                onPeek={() => {
                  round.useSupport("hint", 1);
                  playChrome(koda, "pop");
                  setPeek(h.nook);
                }}
                onHear={() => void say(question.spec.shadow && !found.includes(h.nook) ? (question.prompt ?? "") : thingName(h.thing), { quiet: true })} />
            ))}
          </ul>
        </div>
      )}
    </PlaceRound>
  );
};

/** A friend to find: its picture, its name, and a tick once it is out. Tap to hear the name; turned over (`down`), tap to peek. */
export const WantedCard: React.FC<{ thing: Thing; name?: string; shadow?: boolean; found: boolean; flips?: boolean; down?: boolean; onHear(): void; onPeek(): void }> = ({ thing, name: given, shadow, found, flips = false, down = false, onHear, onPeek }) => {
  const dark = Boolean(shadow) && !found;
  const name = dark ? to("hunt.who") : given ?? thingName(thing);
  return (
    <li className="[perspective:600px]">
      <button type="button" onClick={down ? onPeek : onHear} aria-label={down ? to("hunt.peek") : found ? to("hunt.foundOne", { thing: name }) : name} className={`koda-press relative w-[5.25rem] rounded-3xl transition ${found ? "bg-gradient-to-b from-emerald-100 to-white ring-2 ring-emerald-500" : "koda-glass-chip"}`}>
        <span className={`relative block transition-transform duration-500 [transform-style:preserve-3d] motion-reduce:transition-none ${down ? "[transform:rotateY(180deg)]" : ""}`}>
          <span aria-hidden={down || undefined} className="flex flex-col items-center px-1 pb-1.5 pt-1 [backface-visibility:hidden]">
            <ThingPicture thing={thing} shadow={dark} className="size-14" />
            <span className={`w-full text-center font-bold leading-5 text-slate-900 [overflow-wrap:anywhere] ${name.split(" ").some((word) => word.length > 8) ? "text-[0.6875rem]" : "text-sm"}`}>{name}</span>
          </span>
          {flips && <span aria-hidden className="absolute inset-0 grid place-items-center rounded-3xl bg-gradient-to-br from-violet-500/90 to-indigo-600/90 text-4xl font-black text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.6)] ring-1 ring-white/70 [backface-visibility:hidden] [transform:rotateY(180deg)]">?</span>}
        </span>
        {found && (
          <span aria-hidden className="koda-thought absolute -right-1 -top-1 grid size-6 place-items-center rounded-full bg-emerald-600 text-white shadow">
            <Check className="size-4" strokeWidth={3.5} />
          </span>
        )}
      </button>
    </li>
  );
};

const demoSteps = (): DemoStep[] => [
  { caption: to("demo.picture"), hand: [[0.5, 0.86]] },
  { caption: to("demo.look"), hand: [] },
  { caption: to("demo.tap"), hand: [[0.5, 0.4]] },
];

/** The demo: a rabbit's ears over a pot; a tap, and it is out. */
const Demo: React.FC<{ step: number; phase: DemoPhase }> = ({ step, phase }) => {
  const out = step === 2 && phase === "done";
  return (
    <div aria-hidden className="relative h-full w-full overflow-hidden rounded-3xl bg-gradient-to-b from-sky-200 to-emerald-200">
      <div className={`absolute left-1/2 -translate-x-1/2 transition-all duration-500 ${out ? "top-[2%]" : "top-[20%]"}`}>
        <ThingPicture thing={{ kind: "rabbit" }} className="size-28" />
      </div>
      <div className="absolute left-1/2 top-[38%] h-[30%] w-[38%] -translate-x-1/2 rounded-b-[3rem] rounded-t-xl bg-orange-800" />
      <div className={`absolute bottom-2 left-1/2 flex -translate-x-1/2 rounded-3xl p-1 ${out ? "bg-emerald-100 ring-2 ring-emerald-500" : "bg-white/80"}`}>
        <ThingPicture thing={{ kind: "rabbit" }} className="size-14" />
      </div>
    </div>
  );
};
