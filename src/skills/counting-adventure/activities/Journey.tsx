import React, { useMemo, useRef, useState } from "react";
import type { KodaSDK } from "../../types";
import { playChrome } from "../../kit";
import { numberWord } from "../../kit/number/words";
import { World3D, prefersMotion } from "../../kit/world3d/World3D";
import { supportsWebGL } from "../../kit/world3d/supportsWebGL";
import { journeyPhases, markJourneySeen, seenJourney, type JourneyPhase } from "../../kit/world3d/journey";
import { buildJourneyMap, type MapStop } from "../../kit/world3d/places/journeyMap";
import { buildTrail, type TrailHandle } from "../../kit/world3d/places/trail";
import { trailCourse } from "../../kit/world3d/places/trailCourse";
import type { Vec3 } from "../../kit/world3d/physics";
import { ta } from "../internal/i18n";
import { buildBridgesGate, buildLanternsGate, buildStonesGate, type GateHandle } from "../internal/gates/gateScenes";
import { bridgesPuzzle, lanternsLayout, stonesLayout } from "../internal/gates/gateLayouts";

/** The 15 stops of the counting journey, in lesson order, each with its colour (never yellow). */
export const JOURNEY: readonly { lessonId: string; color: string; gate?: GateKind }[] = [
  { lessonId: "count-in-a-row", color: "#4fb0de", gate: "stones" },
  { lessonId: "count-scattered-objects", color: "#5aa646", gate: "lanterns" },
  { lessonId: "comparing-two-groups", color: "#ef7aa8", gate: "bridges" },
  { lessonId: "quick-dice-patterns", color: "#8b5cf6" },
  { lessonId: "quick-dot-groups", color: "#6d4fd8" },
  { lessonId: "two-color-groups", color: "#38a3c9" },
  { lessonId: "ten-frame-5-and-more", color: "#e0736b" },
  { lessonId: "making-10", color: "#7c5cf0" },
  { lessonId: "teen-numbers", color: "#3f8a9a" },
  { lessonId: "skip-counting-by-2s-and-5s", color: "#4fae6a" },
  { lessonId: "count-by-10s-up-to-100", color: "#c45ad6" },
  { lessonId: "find-the-missing-number", color: "#b07a4f" },
  { lessonId: "make-a-ten", color: "#e48a3c" },
  { lessonId: "make-a-hundred", color: "#9a7b5c" },
  { lessonId: "build-numbers-with-hundreds-tens-ones", color: "#5b7bd6" },
];

export type GateKind = "stones" | "lanterns" | "bridges";

/**
 * Wait for Koda's line, but never longer than `ms`: a voice that is cut off
 * (or never reports its end) must not leave the child stuck at the gate.
 */
export const spoken = (line: Promise<void>, ms = 3500): Promise<void> =>
  Promise.race([line, new Promise<void>((done) => window.setTimeout(done, ms))]);

/** Map stops for this learner: done stops carry stars, this one glows, later ones wait. */
export function journeyStops(skillId: string, current: number, lessonStars: Readonly<Record<string, number>> = {}): MapStop[] {
  return JOURNEY.map((stop, i) => {
    const stars = lessonStars[`${skillId}/${stop.lessonId}`] ?? 0;
    return {
      label: ta(`stops.${i + 1}`),
      color: stop.color,
      stars,
      state: i === current ? "current" : stars > 0 ? "done" : i < current ? "done" : "locked",
    };
  });
}

interface JourneyIntroProps {
  koda: KodaSDK;
  lessonId: string;
  practice: boolean;
  say(line: string): Promise<void>;
  lessonStars?: Readonly<Record<string, number>>;
  /** Everything before the instruction card is done (or skipped). */
  onArrive(): void;
}

/**
 * The way into a lesson: the journey map, the trail, the gate puzzle. Calls
 * `onArrive` when the child is through (or skipped, after the first time).
 * Renders nothing when the lesson has no way in (practice, trails off).
 */
export const JourneyIntro: React.FC<JourneyIntroProps> = ({ koda, lessonId, practice, say, lessonStars, onArrive }) => {
  const index = Math.max(0, JOURNEY.findIndex((s) => s.lessonId === lessonId));
  const stop = JOURNEY[index];
  const seenKey = `${koda.skillId}/${lessonId}`;
  const [seen] = useState(() => seenJourney(seenKey));
  const phases = useMemo(
    () =>
      journeyPhases({
        practice,
        motion: prefersMotion(),
        flat: !supportsWebGL(),
        trailOn: koda.config.isEnabled("adventure_trail", true) && Boolean(stop.gate),
        seenBefore: seen,
      }).filter((p): p is Exclude<JourneyPhase, "intro" | "play"> => p !== "intro" && p !== "play"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [step, setStep] = useState(0);
  const arrivedOnce = useRef(false);
  const next = () => {
    if (step + 1 < phases.length) setStep(step + 1);
    else finish();
  };
  const finish = () => {
    if (arrivedOnce.current) return;
    arrivedOnce.current = true;
    markJourneySeen(seenKey);
    onArrive();
  };
  // Nothing to walk through: straight to the instruction card.
  React.useEffect(() => {
    if (phases.length === 0) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (phases.length === 0) return null;

  const phase = phases[step];
  return (
    <div className="absolute inset-0">
      {phase === "map" && <MapPhase koda={koda} index={index} lessonStars={lessonStars} say={say} onGo={next} />}
      {phase === "trail" && <TrailPhase koda={koda} accent={stop.color} say={say} onArrive={next} />}
      {phase === "gate" && stop.gate && <GatePhase kind={stop.gate} koda={koda} accent={stop.color} say={say} onSolved={finish} />}
      {seen && (
        <button
          type="button"
          onClick={finish}
          className="absolute right-3 top-3 z-20 min-h-11 rounded-full bg-white/90 px-4 text-sm font-bold text-ink-900 shadow-md"
        >
          {ta("journey.skip")}
        </button>
      )}
    </div>
  );
};

const MapPhase: React.FC<{ koda: KodaSDK; index: number; lessonStars?: Readonly<Record<string, number>>; say(line: string): Promise<void>; onGo(): void }> = ({
  koda,
  index,
  lessonStars,
  say,
  onGo,
}) => {
  const stops = useMemo(() => journeyStops(koda.skillId, index, lessonStars), [koda.skillId, index, lessonStars]);
  const build = useMemo(() => buildJourneyMap(stops), [stops]);
  const [ready, setReady] = useState(false);
  return (
    <div className="absolute inset-0">
      <World3D
        build={build}
        label={ta("journey.map")}
        fallback={null}
        onReady={(handle) => {
          void handle.arrive().then(() => {
            setReady(true);
            void say(ta(`stops.${index + 1}`));
          });
        }}
        onLost={onGo}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center gap-2">
        <p className="rounded-full bg-white/90 px-4 py-1 text-base font-extrabold text-violet-800 shadow">
          {index + 1}. {ta(`stops.${index + 1}`)}
        </p>
        <button
          type="button"
          onClick={onGo}
          disabled={!ready}
          className="pointer-events-auto h-12 min-w-40 rounded-2xl bg-violet-600 px-6 text-lg font-extrabold text-white shadow-lg disabled:opacity-60"
        >
          {ta("journey.go")}
        </button>
      </div>
    </div>
  );
};

const TrailPhase: React.FC<{ koda: KodaSDK; accent: string; say(line: string): Promise<void>; onArrive(): void }> = ({ koda, accent, say, onArrive }) => {
  const trail = useRef<TrailHandle | null>(null);
  const [cue, setCue] = useState(0);
  const [cueOn, setCueOn] = useState(false);
  const [fell, setFell] = useState(false);
  const [there, setThere] = useState(false);
  const build = useMemo(
    () =>
      buildTrail(
        trailCourse(),
        {
          onCue: () => {
            setCue((n) => n + 1);
            setCueOn(true);
            window.setTimeout(() => setCueOn(false), 700);
            playChrome(koda, "hint");
          },
          onClear: () => {
            playChrome(koda, "pop");
            void say(ta("journey.nice"));
          },
          onFall: () => {
            playChrome(koda, "thud");
            koda.haptics.tap();
            setFell(true);
            void say(ta("journey.fell"));
          },
          onArrive: () => {
            setThere(true);
            playChrome(koda, "success");
            void spoken(say(ta("journey.arrived")), 2500).then(onArrive);
          },
        },
        accent,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const jump = () => {
    if (fell || there) return;
    if (trail.current?.jump()) playChrome(koda, "hop");
    koda.haptics.tap();
  };
  const again = () => {
    setFell(false);
    trail.current?.restart();
  };
  return (
    <div className="absolute inset-0">
      <World3D
        build={build}
        label={ta("journey.jump")}
        fallback={null}
        onReady={(handle) => {
          trail.current = handle;
          void say(ta("journey.jump"));
        }}
        onLost={onArrive}
      />
      {/* The whole scene is the jump button: any tap, or Space/Enter. */}
      {!fell && (
        <button
          type="button"
          onPointerDown={jump}
          onKeyDown={(e) => (e.key === " " || e.key === "Enter") && jump()}
          aria-label={ta("journey.jump")}
          className="absolute inset-0 z-10 cursor-pointer bg-transparent"
        />
      )}
      {cueOn && !fell && (
        <p
          key={cue}
          className="pointer-events-none absolute inset-x-0 top-[38%] z-10 animate-[ping_0.7s_ease-out_1] text-center text-5xl font-black text-white drop-shadow-[0_3px_8px_rgba(60,30,140,0.7)]"
          aria-hidden
        >
          {ta("journey.cue")}
        </p>
      )}
      {!fell && !there && (
        <p className="pointer-events-none absolute inset-x-0 bottom-4 z-10 text-center text-xl font-extrabold text-white drop-shadow-[0_2px_6px_rgba(40,20,90,0.6)]">{ta("journey.jump")}</p>
      )}
      {fell && (
        <div className="absolute inset-0 z-20 flex items-end justify-center bg-gradient-to-t from-ink-900/40 via-transparent to-transparent p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 text-center shadow-2xl" role="dialog" aria-label={ta("journey.fell")}>
            <p className="text-lg font-extrabold text-ink-900">{ta("journey.fell")}</p>
            <button type="button" onClick={again} className="mt-3 h-12 w-full rounded-2xl bg-violet-600 text-lg font-extrabold text-white shadow-md">
              {ta("journey.again")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface GatePhaseProps {
  kind: GateKind;
  koda: KodaSDK;
  accent: string;
  say(line: string): Promise<void>;
  onSolved(): void;
}

export const GatePhase: React.FC<GatePhaseProps> = (props) =>
  props.kind === "bridges" ? <BridgesGate {...props} /> : <TapGate {...props} kind={props.kind} />;

/** Stones or lanterns: tap each one once. The child counts; the gate only opens when none is missed. */
const TapGate: React.FC<GatePhaseProps & { kind: "stones" | "lanterns" }> = ({ kind, koda, accent, say, onSolved }) => {
  const spots: Vec3[] = useMemo(() => (kind === "stones" ? stonesLayout(3 + Math.floor(Math.random() * 3)) : lanternsLayout(5 + Math.floor(Math.random() * 3))), [kind]);
  const prefix = kind === "stones" ? "stone" : "lantern";
  const ids = spots.map((_, i) => `${prefix}-${i}`);
  const [tapped, setTapped] = useState<string[]>([]);
  const [nudge, setNudge] = useState<string | null>(null);
  const scene = useRef<GateHandle | null>(null);
  const [is3d, setIs3d] = useState(false);
  const build = useMemo(() => (kind === "stones" ? buildStonesGate(spots) : buildLanternsGate(spots, accent)), [kind, spots, accent]);
  const done = useRef(false);

  const tap = (id: string) => {
    if (done.current) return;
    if (tapped.includes(id)) {
      setNudge(ta(`gate.${kind}.already`));
      scene.current?.think();
      return;
    }
    const next = [...tapped, id];
    setTapped(next);
    setNudge(null);
    koda.haptics.tap();
    playChrome(koda, "pop");
    scene.current?.mark(id, next.length);
    const number = spoken(say(numberWord(next.length)), 1500);
    if (next.length === spots.length) {
      done.current = true;
      void number
        .then(() => spoken(say(ta(`gate.${kind}.done`, { count: spots.length }))))
        .then(() => scene.current?.finish() ?? Promise.resolve())
        .then(onSolved);
    }
  };

  const buttons = (flat: boolean) =>
    ids.map((id, i) => {
      const n = tapped.indexOf(id) + 1;
      const p = spots[i];
      return (
        <button
          key={id}
          type="button"
          onClick={() => tap(id)}
          aria-label={n ? ta(`gate.${kind}.counted`, { n }) : ta(`gate.${kind}.label`, { n: i + 1 })}
          className={flat ? "absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-xl font-extrabold text-violet-700 shadow-md" : "sr-only"}
          style={flat ? { left: `${((p.x + 4) / 8) * 100}%`, top: `${((p.z + 3) / 6) * 100}%` } : undefined}
        >
          {flat ? (n ? n : kind === "stones" ? "◯" : "✦") : null}
        </button>
      );
    });

  return (
    <GateFrame prompt={ta(`gate.${kind}.prompt`)} nudge={nudge} say={say}>
      <World3D
        build={build}
        label={ta(`gate.${kind}.prompt`)}
        fallback={<div className="relative h-full w-full rounded-3xl bg-gradient-to-b from-sky-200 to-emerald-200">{buttons(true)}</div>}
        onReady={(handle) => {
          scene.current = handle;
          setIs3d(true);
        }}
        onPick={tap}
        onLost={() => {
          scene.current = null;
          setIs3d(false);
        }}
      />
      {is3d && <div className="sr-only">{buttons(false)}</div>}
    </GateFrame>
  );
};

/** Two bridges: tap planks to number them, then cross the bridge with more. */
const BridgesGate: React.FC<GatePhaseProps> = ({ koda, say, onSolved }) => {
  const planks = useMemo(() => bridgesPuzzle(), []);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [nudge, setNudge] = useState<string | null>(null);
  const scene = useRef<GateHandle | null>(null);
  const [is3d, setIs3d] = useState(false);
  const build = useMemo(() => buildBridgesGate(planks), [planks]);
  const done = useRef(false);
  const numbered = (side: "left" | "right") => Object.keys(counts).filter((k) => k.startsWith(side)).length;

  const tapPlank = (id: string) => {
    if (done.current || counts[id]) return;
    const side = id.startsWith("left") ? "left" : "right";
    const n = numbered(side) + 1;
    setCounts({ ...counts, [id]: n });
    playChrome(koda, "pop");
    koda.haptics.tap();
    scene.current?.mark(id, n);
    void say(numberWord(n));
  };

  const cross = (side: "left" | "right") => {
    if (done.current) return;
    const more = planks.left > planks.right ? "left" : "right";
    if (side !== more) {
      setNudge(ta("gate.bridges.hint"));
      scene.current?.think();
      void say(ta("gate.bridges.hint"));
      return;
    }
    done.current = true;
    setNudge(null);
    playChrome(koda, "success");
    void spoken(say(ta("gate.bridges.done", { count: planks[side] })))
      .then(() => scene.current?.finish(side) ?? Promise.resolve())
      .then(onSolved);
  };

  const plankButtons = (flat: boolean) =>
    (["left", "right"] as const).map((side) => (
      <div key={side} className={flat ? "flex flex-col items-center gap-1" : undefined}>
        {Array.from({ length: planks[side] }, (_, i) => {
          const id = `${side}-${i}`;
          const n = counts[id];
          return (
            <button
              key={id}
              type="button"
              onClick={() => tapPlank(id)}
              aria-label={n ? ta("gate.bridges.counted", { n }) : ta(side === "left" ? "gate.bridges.plankLeft" : "gate.bridges.plankRight", { n: i + 1 })}
              className={flat ? "h-9 w-24 rounded-md bg-[#a0703f] text-sm font-bold text-white" : "sr-only"}
            >
              {flat ? n ?? "" : null}
            </button>
          );
        })}
      </div>
    ));

  return (
    <GateFrame
      prompt={ta("gate.bridges.prompt")}
      nudge={nudge}
      say={say}
      actions={
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => cross("left")} className="min-h-12 rounded-2xl bg-violet-600 px-3 text-base font-extrabold text-white shadow-md">
            {ta("gate.bridges.left")}
          </button>
          <button type="button" onClick={() => cross("right")} className="min-h-12 rounded-2xl bg-violet-600 px-3 text-base font-extrabold text-white shadow-md">
            {ta("gate.bridges.right")}
          </button>
        </div>
      }
    >
      <World3D
        build={build}
        label={ta("gate.bridges.prompt")}
        fallback={<div className="flex h-full w-full items-center justify-around rounded-3xl bg-sky-200">{plankButtons(true)}</div>}
        onReady={(handle) => {
          scene.current = handle;
          setIs3d(true);
        }}
        onPick={tapPlank}
        onLost={() => {
          scene.current = null;
          setIs3d(false);
        }}
      />
      {is3d && <div className="sr-only">{plankButtons(false)}</div>}
    </GateFrame>
  );
};

/** A gate's frame: the puzzle's instruction (said once), the scene, a nudge, and its buttons. */
const GateFrame: React.FC<{ prompt: string; nudge: string | null; say(line: string): Promise<void>; actions?: React.ReactNode; children: React.ReactNode }> = ({
  prompt,
  nudge,
  say,
  actions,
  children,
}) => {
  React.useEffect(() => {
    void say(prompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="relative min-h-0 flex-1">{children}</div>
      <div className="space-y-2 bg-white/95 p-3">
        <p className="text-center text-base font-extrabold text-ink-900" role="status">
          {nudge ?? prompt}
        </p>
        {actions}
      </div>
    </div>
  );
};
